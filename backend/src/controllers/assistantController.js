import path from 'path';
import fs from 'fs';
import { query } from '../database/db.js';
import { saveBufferAsMediaVaultFile } from '../utils/vaultFileSaver.js';
import * as assistantService from '../services/assistantService.js';
import * as docGenService from '../services/docGenService.js';
import * as conversionService from '../services/conversionService.js';
import * as posterService from '../services/posterService.js';
import * as ttsService from '../services/ttsService.js';

export async function handleAssistantChat(req, res, next) {
  try {
    const userId = req.user.id;
    const message = req.body.message || req.body.prompt || '';
    const { fileId } = req.body;
    const uploadDir = process.env.MEDIAVAULT_UPLOADS_DIR
      ? path.resolve(process.env.MEDIAVAULT_UPLOADS_DIR)
      : path.resolve(process.cwd(), 'uploads');

    let inputPath = null;
    let originalName = null;
    let ext = '';

    // Check if new file uploaded directly in chat
    if (req.file) {
      inputPath = req.file.path;
      originalName = req.file.originalname;
      ext = path.extname(originalName).replace('.', '').toLowerCase();
    }
    // Check if selecting an existing file from MediaVault
    else if (fileId) {
      const fileRes = await query('SELECT * FROM files WHERE id = $1 AND user_id = $2', [fileId, userId]);
      if (fileRes.rows.length > 0) {
        const row = fileRes.rows[0];
        inputPath = path.resolve(row.file_path);
        originalName = row.original_name;
        ext = (row.extension || path.extname(originalName).replace('.', '')).toLowerCase();
      }
    }

    const lang = assistantService.detectLanguage(message);

    // Helper: persist every chat turn & active poster state permanently per user in DB
    const sendAndPersist = async (payload) => {
      try {
        const attachmentMeta = originalName
          ? {
              name: originalName,
              size: req.file?.size || null,
              fileId: fileId || null
            }
          : null;

        await query(
          `INSERT INTO assistant_messages (user_id, sender, text, attachment)
           VALUES ($1, 'user', $2, $3)`,
          [userId, message, attachmentMeta ? JSON.stringify(attachmentMeta) : null]
        );

        // Keep DB lightweight by storing persistent download URL instead of multi-MB base64 data URIs
        const savedPreviewUrl = payload.file?.id
          ? `/api/files/${payload.file.id}/download`
          : (payload.previewUrl && !String(payload.previewUrl).startsWith('data:') ? payload.previewUrl : null);

        await query(
          `INSERT INTO assistant_messages (
             user_id, sender, text, operation, preview_url, download_url,
             out_filename, out_ext, file_size, file_id, studio_template, metadata
           ) VALUES ($1, 'assistant', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            userId,
            payload.reply || '',
            payload.operation || null,
            savedPreviewUrl,
            payload.downloadUrl || null,
            payload.outFilename || null,
            payload.outExt || null,
            payload.size || null,
            payload.file?.id || null,
            payload.studioTemplate ? JSON.stringify(payload.studioTemplate) : null,
            JSON.stringify(payload.metadata || {})
          ]
        );

        if (payload.posterState) {
          await query(
            `INSERT INTO assistant_state (user_id, poster_state, poster_template, updated_at)
             VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
             ON CONFLICT (user_id)
             DO UPDATE SET
               poster_state = EXCLUDED.poster_state,
               poster_template = EXCLUDED.poster_template,
               updated_at = CURRENT_TIMESTAMP`,
            [
              userId,
              JSON.stringify(payload.posterState),
              payload.studioTemplate ? JSON.stringify(payload.studioTemplate) : null
            ]
          );
        }
      } catch (persistErr) {
        console.warn('Could not persist AI Copilot history:', persistErr.message);
      }
      return res.json(payload);
    };

    // Parse active poster state if sent by client for multi-turn poster editing
    let existingPosterState = null;
    if (req.body.posterState) {
      try {
        existingPosterState = typeof req.body.posterState === 'string'
          ? JSON.parse(req.body.posterState)
          : req.body.posterState;
      } catch {
        existingPosterState = null;
      }
    }

    // 0. CHECK FIRST: AI Poster Creation & Multi-Turn Conversational Editing
    const hasAttachedImage = Boolean(
      inputPath &&
      fs.existsSync(inputPath) &&
      ['jpg', 'jpeg', 'png', 'webp', 'avif', 'bmp'].includes(ext)
    );
    if (posterService.isPosterRequest(message, Boolean(existingPosterState), hasAttachedImage)) {
      const wantsFreshPoster = posterService.isNewPosterCreation(message, Boolean(existingPosterState));
      const keepOldLogo = !wantsFreshPoster || /\b(same\s+logo|keep\s+logo|previous\s+logo)\b/i.test(message);

      let imageInfo = null;
      if (hasAttachedImage) {
        const usageMode = posterService.detectImageUsageMode(message, wantsFreshPoster ? null : existingPosterState);
        let persistedFileId = fileId || null;

        // Persist directly-uploaded logo/bg into Vault so it survives follow-up poster edits
        if (!persistedFileId && req.file?.path && fs.existsSync(req.file.path)) {
          try {
            const imgBuf = fs.readFileSync(req.file.path);
            const savedAsset = await saveBufferAsMediaVaultFile(
              userId,
              imgBuf,
              req.file.originalname || `poster-${usageMode}.png`,
              { summary: `AI Poster ${usageMode === 'logo' ? 'Logo' : 'Background'} Asset` }
            );
            persistedFileId = savedAsset.id;
          } catch (persistErr) {
            console.warn('Could not persist poster image asset:', persistErr.message);
          }
        }

        imageInfo = { filePath: inputPath, fileId: persistedFileId, mode: usageMode };
      }

      // Hydrate previously saved logo & background only when editing the active poster
      const hydratedState = (!wantsFreshPoster && existingPosterState) ? { ...existingPosterState } : null;
      if (hydratedState?.logoFileId && keepOldLogo && (!imageInfo || imageInfo.mode !== 'logo')) {
        const logoRes = await query('SELECT file_path FROM files WHERE id = $1 AND user_id = $2', [hydratedState.logoFileId, userId]);
        if (logoRes.rows.length > 0 && fs.existsSync(logoRes.rows[0].file_path)) {
          hydratedState.logoImagePath = logoRes.rows[0].file_path;
        }
      }
      if (hydratedState?.bgFileId && (!imageInfo || imageInfo.mode !== 'background')) {
        const bgRes = await query('SELECT file_path FROM files WHERE id = $1 AND user_id = $2', [hydratedState.bgFileId, userId]);
        if (bgRes.rows.length > 0 && fs.existsSync(bgRes.rows[0].file_path)) {
          hydratedState.bgImagePath = bgRes.rows[0].file_path;
        }
      }

      const { state: nextPosterState, changes, isEditing } = posterService.buildOrEditPosterState(
        message,
        hydratedState,
        imageInfo
      );

      const rendered = await posterService.renderPoster(nextPosterState, uploadDir);
      const outputBuffer = fs.readFileSync(rendered.outputPath);
      try {
        fs.unlinkSync(rendered.outputPath);
      } catch {
        // Ignore cleanup error
      }

      const safeSummary = `AI Poster Studio: ${isEditing ? 'Edited' : 'Created'} "${nextPosterState.title}"`.substring(0, 240);
      const savedFile = await saveBufferAsMediaVaultFile(
        userId,
        outputBuffer,
        rendered.outFilename,
        { summary: safeSummary }
      );

      const previewUrl = `data:image/png;base64,${outputBuffer.toString('base64')}`;
      const changeSummary = changes.length > 0 ? changes.join(' • ') : 'Rendered poster';

      let reply = '';
      if (lang === 'tanglish') {
        reply = isEditing
          ? `Super! Unga poster-ah successfully update panniten (${changeSummary})! Innum title, subtitle, date, venue, theme/color (red/blue/gold/emerald/sunset/minimal), size (square/landscape/portrait) mathanum na direct-ah sollunga — illa "Edit in Design Studio" click panni Konva canvas-la drag/edit pannikalam! 🎨✨`
          : `Kandippa! Unga "${nextPosterState.title}" poster-ah ${rendered.themeName} theme-la (${rendered.width}×${rendered.height}) ready panniten! Title, date, venue, color/theme, button text, background photo ellamae chat-laye edit pannalam — illa "Edit in Design Studio" click panni layers edit pannikalam! 🎨✨`;
      } else if (lang === 'tamil') {
        reply = isEditing
          ? `அற்புதம்! உங்கள் போஸ்டர் வெற்றிகரமாகத் திருத்தப்பட்டது (${changeSummary})! மேலும் தலைப்பு, தேதி, இடம், நிறம் அல்லது அளவை மாற்ற இங்கேயே கூறலாம் — அல்லது "Edit in Design Studio" மூலம் கான்வாஸில் திருத்தலாம்! 🎨✨`
          : `நிச்சயமாக! உங்கள் "${nextPosterState.title}" போஸ்டரை ${rendered.themeName} தீமில் (${rendered.width}×${rendered.height}) தயார் செய்துவிட்டேன்! தலைப்பு, நிறம், தேதி, இடம் ஆகியவற்றை இங்கேயே உரையாடல் மூலம் மாற்றலாம்! 🎨✨`;
      } else if (lang === 'hindi') {
        reply = isEditing
          ? `बढ़िया! आपका पोस्टर सफलतापूर्वक अपडेट हो गया (${changeSummary})! शीर्षक, तारीख, स्थान, थीम (light/dark/red/blue/gold) या आकार बदलने के लिए यहीं बताएं — या "Edit in Design Studio" पर क्लिक करें! 🎨✨`
          : `आपका "${nextPosterState.title}" पोस्टर ${rendered.themeName} थीम (${rendered.width}×${rendered.height}) में तैयार है! शीर्षक, तारीख, स्थान, रंग या साइज बदलने के लिए चैट में लिखें या बोलें! 🎨✨`;
      } else if (lang === 'malayalam') {
        reply = isEditing
          ? `സൂപ്പർ! നിങ്ങളുടെ പോസ്റ്റർ വിജയകരമായി അപ്‌ഡേറ്റ് ചെയ്തു (${changeSummary})! ശീർഷകം, തീയതി, സ്ഥലം, തീം (light/dark) അല്ലെങ്കിൽ സൈസ് മാറ്റാൻ ഇവിടെ ചോദിക്കാം — അല്ലെങ്കിൽ "Edit in Design Studio" ക്ലിക്ക് ചെയ്യാം! 🎨✨`
          : `നിങ്ങളുടെ "${nextPosterState.title}" പോസ്റ്റർ ${rendered.themeName} തീമിൽ (${rendered.width}×${rendered.height}) തയ്യാറാണ്! മാറ്റങ്ങൾക്കായി ഇവിടെ ടൈപ്പ് ചെയ്യുകയോ സംസാരിക്കുകയോ ചെയ്യൂ! 🎨✨`;
      } else if (lang === 'telugu') {
        reply = isEditing
          ? `అద్భుతం! మీ పోస్టర్ విజయవంతంగా అప్‌డేట్ చేయబడింది (${changeSummary})! శీర్షిక, తేదీ, వేదిక, థీమ్ (light/dark) లేదా సైజ్ మార్చడానికి ఇక్కడే చెప్పండి — లేదా "Edit in Design Studio" క్లిక్ చేయండి! 🎨✨`
          : `మీ "${nextPosterState.title}" పోస్టర్ ${rendered.themeName} థీమ్‌లో (${rendered.width}×${rendered.height}) సిద్ధంగా ఉంది! మార్పుల కోసం ఇక్కడ టైప్ చేయండి లేదా మైక్ ద్వారా చెప్పండి! 🎨✨`;
      } else {
        reply = isEditing
          ? `Done! I updated your poster (${changeSummary}). Keep chatting to change the title, subtitle, date, venue, badge, button text, theme (crimson/royal/emerald/sunset/ocean/neon/minimal), or size — or click "Edit in Design Studio" to fine-tune layers visually! 🎨✨`
          : `Your "${nextPosterState.title}" poster is ready in ${rendered.themeName} (${rendered.width}×${rendered.height})! Tell me any edits right here (e.g., "Change title to ...", "Switch to gold theme", "Change date to 28 Jan") or click "Edit in Design Studio" to customize every layer! 🎨✨`;
      }

      // Remove server file paths before returning state to browser
      const safePosterState = { ...nextPosterState };
      if (safePosterState.bgImagePath) safePosterState.hasBgImage = true;
      if (safePosterState.logoImagePath) safePosterState.hasLogoImage = true;
      delete safePosterState.bgImagePath;
      delete safePosterState.logoImagePath;

      return await sendAndPersist({
        success: true,
        reply,
        operation: isEditing ? 'AI Poster Updated' : 'AI Poster Created',
        file: savedFile,
        downloadUrl: `/api/files/${savedFile.id}/download`,
        previewUrl,
        outFilename: rendered.outFilename,
        outExt: 'png',
        size: outputBuffer.length,
        posterState: safePosterState,
        studioTemplate: rendered.studioTemplate,
        metadata: {
          theme: rendered.themeName,
          width: rendered.width,
          height: rendered.height,
          changes
        }
      });
    }

    // 0. CHECK FIRST: Text to Audio (TTS) Request
    const lowerMsg = message.toLowerCase().trim();
    const isTtsRequest =
      lowerMsg.includes('txt to audio') ||
      lowerMsg.includes('text to audio') ||
      lowerMsg.includes('text to speech') ||
      lowerMsg.includes('txt to speech') ||
      lowerMsg.includes('text to mp3') ||
      lowerMsg.includes('txt to mp3') ||
      lowerMsg.includes('to audio') ||
      lowerMsg.includes('to speech') ||
      lowerMsg.includes('text-ah audio') ||
      lowerMsg.includes('text ah audio') ||
      lowerMsg.includes('audio-va mathu') ||
      lowerMsg.includes('audio va mathu') ||
      lowerMsg.includes('voice-ah mathu') ||
      lowerMsg.includes('voice ah mathu') ||
      lowerMsg.includes('speak this') ||
      lowerMsg.includes('read aloud') ||
      lowerMsg.includes('audio generate') ||
      lowerMsg.includes('ஆடியோவாக மாற்று') ||
      lowerMsg.includes('குரலாக மாற்று') ||
      lowerMsg.includes('ऑडियो में बदलो') ||
      lowerMsg.includes('आवाज में बदलो') ||
      lowerMsg.includes('ഓഡിയോ ആക്ക') ||
      lowerMsg.includes('ఆడియోగా మార్చు');

    if (isTtsRequest) {
      let textToSpeak = message;
      const stripPatterns = [
        /txt\s+to\s+audio/gi,
        /text\s+to\s+audio/gi,
        /text\s+to\s+speech/gi,
        /txt\s+to\s+speech/gi,
        /text\s+to\s+mp3/gi,
        /txt\s+to\s+mp3/gi,
        /to\s+audio/gi,
        /to\s+speech/gi,
        /text-?ah\s+audio-?va\s+mathu/gi,
        /audio-?va\s+mathu/gi,
        /audio\s+va\s+mathu/gi,
        /voice-?ah\s+mathu/gi,
        /voice\s+ah\s+mathu/gi,
        /speak\s+this/gi,
        /read\s+aloud/gi,
        /\btts\b/gi
      ];
      for (const p of stripPatterns) {
        textToSpeak = textToSpeak.replace(p, '').trim();
      }

      // If text in message is too short and there's an attached file, read from attached file!
      if (textToSpeak.length < 5 && inputPath && fs.existsSync(inputPath)) {
        textToSpeak = inputPath; // convertTextToAudio handles docx, pdf, txt files automatically!
      } else if (textToSpeak.length < 5) {
        textToSpeak = 'MediaVault digital asset management and universal converter.';
      }

      const timestamp = Date.now();
      const outFilename = `narration-${timestamp}.mp3`;
      const outputPath = path.join(uploadDir, outFilename);

      const ttsLangMap = { tamil: 'ta', hindi: 'hi', malayalam: 'ml', telugu: 'te' };
      await conversionService.convertTextToAudio(textToSpeak, outputPath, {
        language: ttsLangMap[lang] || 'en'
      });

      const outputBuffer = fs.readFileSync(outputPath);
      const safeSummary = `AI Copilot: Text to Audio (MP3 Narration)`.substring(0, 240);
      const savedFile = await saveBufferAsMediaVaultFile(
        userId,
        outputBuffer,
        outFilename,
        { summary: safeSummary }
      );

      let reply = '';
      if (lang === 'tanglish') {
        reply = `Super! Neenga kudutha text-ah natural voice MP3 audio-va successfully convert panniten! Keela player-la direct-ah kettu download pannikonga! 🎙️🔊✨`;
      } else if (lang === 'tamil') {
        reply = `அற்புதம்! நீங்கள் அளித்த உரை வெற்றிகரமாக இயற்கை குரல் MP3 ஆடியோவாக மாற்றப்பட்டது! கீழே உள்ள பிளேயரில் நேரடியாகக் கேட்டுப் பதிவிறக்கிக் கொள்ளலாம்! 🎙️🔊✨`;
      } else if (lang === 'hindi') {
        reply = `शानदार! आपका टेक्स्ट सफलतापूर्वक MP3 वॉइस ऑडियो में बदल दिया गया है! नीचे प्लेयर में सुनें और डाउनलोड करें! 🎙️🔊✨`;
      } else if (lang === 'malayalam') {
        reply = `സൂപ്പർ! നിങ്ങളുടെ ടെക്സ്റ്റ് വിജയകരമായി MP3 ഓഡിയോ ആയി മാറ്റി! താഴെയുള്ള പ്ലെയറിൽ കേട്ട് ഡൗൺലോഡ് ചെയ്യൂ! 🎙️🔊✨`;
      } else if (lang === 'telugu') {
        reply = `అద్భుతం! మీ టెక్స్ట్ విజయవంతంగా MP3 ఆడియోగా మార్చబడింది! క్రింది ప్లేయర్‌లో విని డౌన్‌లోడ్ చేసుకోండి! 🎙️🔊✨`;
      } else {
        reply = `I've successfully converted your text into a spoken MP3 audio narration! You can play it directly below or download it. 🎙️🔊✨`;
      }

      return await sendAndPersist({
        success: true,
        reply,
        operation: 'Text to Audio (MP3 Narration)',
        file: savedFile,
        downloadUrl: `/api/files/${savedFile.id}/download`,
        previewUrl: `/api/files/${savedFile.id}/download`,
        outFilename,
        outExt: 'mp3',
        size: savedFile.size,
        metadata: { language: lang }
      });
    }

    // Check if file is attached
    const hasAttachedFile = !!(inputPath && fs.existsSync(inputPath));
    const parsed = hasAttachedFile
      ? assistantService.parseIntent(message, { ext, originalName })
      : { intent: 'general_chat' };

    // CASE 1: File is attached AND user requested an action/conversion on it
    if (hasAttachedFile && parsed.intent !== 'general_chat') {
      const actionResult = await assistantService.executeAssistantAction(parsed, inputPath, originalName, uploadDir);

      // Persist result into MediaVault files table
      const outputBuffer = fs.readFileSync(actionResult.outputPath);
      const safeSummary = `AI Assistant: ${actionResult.operationTitle}`.substring(0, 240);
      const savedFile = await saveBufferAsMediaVaultFile(
        userId,
        outputBuffer,
        actionResult.outFilename,
        { summary: safeSummary }
      );

      // Build intelligent conversational reply
      const replyText = assistantService.buildAssistantResponse(parsed, actionResult);

      // Generate base64 preview for images and stickers
      const isImageLike = ['webp', 'png', 'jpg', 'jpeg', 'gif'].includes(actionResult.outExt);
      const previewUrl = isImageLike
        ? `data:image/${actionResult.outExt === 'jpg' ? 'jpeg' : actionResult.outExt};base64,${outputBuffer.toString('base64')}`
        : `/api/files/${savedFile.id}/download`;

      return await sendAndPersist({
        success: true,
        reply: replyText,
        operation: actionResult.operationTitle,
        file: savedFile,
        downloadUrl: `/api/files/${savedFile.id}/download`,
        previewUrl,
        outFilename: actionResult.outFilename,
        outExt: actionResult.outExt,
        size: actionResult.size,
        metadata: actionResult.metadata
      });
    }

    // CASE 2: User explicitly asking to create/ready a new document like ChatGPT from scratch
    if (docGenService.isDocCreationRequest(message)) {
      const genResult = await docGenService.generateDocumentFromPrompt({
        prompt: message,
        language: lang,
        user: req.user,
        uploadsDir: uploadDir
      });

      // Persist newly generated document into user's MediaVault files
      const outputBuffer = fs.readFileSync(genResult.outputPath);
      const safeSummary = `AI Copilot: ${genResult.operationTitle}`.substring(0, 240);
      const savedFile = await saveBufferAsMediaVaultFile(
        userId,
        outputBuffer,
        genResult.outFilename,
        { summary: safeSummary }
      );

      let reply = '';
      const isPres = genResult.outExt === 'pptx' || genResult.category === 'presentation';
      const isResume = genResult.category === 'resume' && typeof genResult.atsScore === 'number';
      const themeLabel = genResult.themeName || (genResult.isLightTheme ? 'Silicon Valley Light' : 'Cyber Obsidian Dark');

      if (isResume) {
        const rubricLines = (genResult.atsChecks || [])
          .map((c) => `• ${c.label}: ${c.score}/${c.max}`)
          .join('\n');
        const tipLine = genResult.atsTips?.[0] || 'Customize dates & company names before applying.';
        if (lang === 'tanglish') {
          reply = `Super! Unga "${genResult.roleTitle || genResult.topic}" resume-ah ${genResult.templateName} template-la (${genResult.outExt.toUpperCase()}) ready panniten!\n\nATS Score: ${genResult.atsScore}/100 — ${genResult.atsGrade}\n${rubricLines}\n\nTip: ${tipLine}\n\nVera template venumna sollunga: Executive, Modern Tech, Minimal Swiss, Creative Split, or Fresher Academic. Keela irunthu download pannikonga!`;
        } else if (lang === 'tamil') {
          reply = `சிறப்பு! உங்கள் "${genResult.roleTitle || genResult.topic}" ரெஸ்யூமை ${genResult.templateName} டெம்ப்ளேட்டில் (${genResult.outExt.toUpperCase()}) தயார் செய்துவிட்டேன்!\n\nATS மதிப்பெண்: ${genResult.atsScore}/100 — ${genResult.atsGrade}\n${rubricLines}\n\nகுறிப்பு: ${tipLine}\n\nவேறு டெம்ப்ளேட்: Executive, Modern Tech, Minimal Swiss, Creative Split, Academic Fresher.`;
        } else if (lang === 'hindi') {
          reply = `शानदार! आपका "${genResult.roleTitle || genResult.topic}" रेज़्यूमे ${genResult.templateName} टेम्पलेट (${genResult.outExt.toUpperCase()}) में तैयार है!\n\nATS स्कोर: ${genResult.atsScore}/100 — ${genResult.atsGrade}\n${rubricLines}\n\nअन्य टेम्पलेट्स: Executive, Modern Tech, Minimal Swiss, Creative Split, Academic Fresher.`;
        } else if (lang === 'malayalam') {
          reply = `മികച്ചത്! നിങ്ങളുടെ "${genResult.roleTitle || genResult.topic}" റെസ്യൂമെ ${genResult.templateName} ടെംപ്ലേറ്റിൽ (${genResult.outExt.toUpperCase()}) തയ്യാറായി!\n\nATS സ്കോർ: ${genResult.atsScore}/100 — ${genResult.atsGrade}\n${rubricLines}`;
        } else if (lang === 'telugu') {
          reply = `అద్భుతం! మీ "${genResult.roleTitle || genResult.topic}" రెజ్యూమె ${genResult.templateName} టెంప్లేట్‌లో (${genResult.outExt.toUpperCase()}) సిద్ధమైంది!\n\nATS స్కోర్: ${genResult.atsScore}/100 — ${genResult.atsGrade}\n${rubricLines}`;
        } else {
          reply = `Your "${genResult.roleTitle || genResult.topic}" resume is ready in ${genResult.outExt.toUpperCase()} using the ${genResult.templateName} template!\n\nATS Score: ${genResult.atsScore}/100 — ${genResult.atsGrade}\n${rubricLines}\n\nTip: ${tipLine}\n\nTry other templates: Executive, Modern Tech, Minimal Swiss, Creative Split, or Academic Fresher. Download below!`;
        }
      } else if (lang === 'tanglish') {
        if (isPres) {
          reply = `Kandippa! Neenga ketta "${genResult.topic}" ${genResult.slideCount || 12}-slide premium ${themeLabel} presentation-ah PowerPoint (${genResult.outExt.toUpperCase()}) format-la successfully ready panni mudichiten! Different elegant templates: Hero Cover, 2-Column Split, 3 Strategic Pillars, 4-Quadrant Tech Stack, Big KPI Metrics & Strategic Roadmap ellam executive visual cards & typography-oda structured-ah iruku. Keela irunthu download pannikonga! 📽️✨`;
        } else {
          reply = `Kandippa! Neenga ketta "${genResult.topic}" document-ah ${genResult.outExt.toUpperCase()} format-la successfully generate panni mudichiten! Professional formatting, tables & structured layout ellamae serthu iruku. Keela irunthu direct-ah preview pathutu download pannikonga! 👍📄✨`;
        }
      } else if (lang === 'tamil') {
        if (isPres) {
          reply = `நிச்சயமாக! நீங்கள் கேட்ட "${genResult.topic}" ${genResult.slideCount || 12}-ஸ்லைடு பிரீமியம் ${themeLabel} பிரசன்டேஷனை பவர்பாயிண்ட் (${genResult.outExt.toUpperCase()}) வடிவில் வெற்றிகரமாகத் தயார் செய்துவிட்டேன்! இதில் கவர் ஸ்லைடு, ஒப்பீட்டு அட்டவணை, முக்கிய தூண்கள், 4-அடுக்கு கட்டமைப்பு, KPI எண்கள் மற்றும் திட்ட வரைபடம் ஆகிய நேர்த்தியான டெம்ப்ளேட்டுகள் சேர்க்கப்பட்டுள்ளன. கீழே உள்ள கார்டிலிருந்து பதிவிறக்கிக் கொள்ளலாம்! 📽️✨`;
        } else {
          reply = `நிச்சயமாக! நீங்கள் கேட்ட "${genResult.topic}" ஆவணத்தை ${genResult.outExt.toUpperCase()} வடிவத்தில் வெற்றிகரமாகத் தயார் செய்துவிட்டேன்! இதில் முறையான தலைப்புகள், கட்டமைப்புகள் மற்றும் அட்டவணைகள் சேர்க்கப்பட்டுள்ளன. கீழே உள்ள கார்டிலிருந்து பதிவிறக்கிக் கொள்ளலாம்! 📄✨`;
        }
      } else if (lang === 'hindi') {
        reply = `बढ़िया! आपका "${genResult.topic}" दस्तावेज़ ${genResult.outExt.toUpperCase()} फ़ॉर्मेट में सफलतापूर्वक तैयार कर दिया गया है! नीचे दिए गए कार्ड से प्रीव्यू और डाउनलोड करें! 📄✨`;
      } else if (lang === 'malayalam') {
        reply = `സൂപ്പർ! നിങ്ങളുടെ "${genResult.topic}" ഡോക്യുമെന്റ് ${genResult.outExt.toUpperCase()} ഫോർമാറ്റിൽ വിജയകരമായി തയ്യാറാക്കി! താഴെ നിന്ന് ഡൗൺലോഡ് ചെയ്യൂ! 📄✨`;
      } else if (lang === 'telugu') {
        reply = `అద్భుతం! మీ "${genResult.topic}" డాక్యుమెంట్ ${genResult.outExt.toUpperCase()} ఫార్మాట్‌లో విజయవంతంగా సిద్ధమైంది! క్రింది కార్డ్ నుండి డౌన్‌లోడ్ చేసుకోండి! 📄✨`;
      } else {
        if (isPres) {
          reply = `I've successfully created your ${genResult.slideCount || 12}-slide premium ${themeLabel} presentation for "${genResult.topic}" in ${genResult.outExt.toUpperCase()} format! It features diverse executive templates: Hero Cover, 2-Column Comparison, 3 Strategic Pillars, 4-Quadrant Tech Stack, Big KPI Metrics, and Strategic Roadmap. You can download and present it right below! 📽️✨`;
        } else {
          reply = `I've successfully created your requested ${genResult.topic} in ${genResult.outExt.toUpperCase()} format! It has been styled with professional structure, typography, and clean formatting. You can preview and download it right below! 📄✨`;
        }
      }

      return await sendAndPersist({
        success: true,
        reply,
        operation: genResult.operationTitle,
        file: savedFile,
        downloadUrl: `/api/files/${savedFile.id}/download`,
        previewUrl: `/api/files/${savedFile.id}/download`,
        outFilename: genResult.outFilename,
        outExt: genResult.outExt,
        size: genResult.size,
        metadata: genResult
      });
    }

    // CASE 3: File is attached but user command was conversational / not recognized
    if (hasAttachedFile) {
      let reply = '';
      if (lang === 'tanglish') {
        reply = `Unga file "${originalName}" attach aagi iruku! Ithula Universal Converter-la iruka ellam conversions-um panna mudiyum:
• Format conversion: "To PDF", "To Word", "To Excel", "To CSV", "To MP3", "To GIF"
• Video & Audio: "Video to GIF", "Extract audio (MP3)", "Audio to Transcript"
• Smart tools: "Remove duplicates", "Reverse GIF", "Create ZIP", "Compress file"
• Visual: "Transparent sticker", "Remove background", "Brightness / Grayscale"`;
      } else if (lang === 'tamil') {
        reply = `உங்கள் கோப்பு "${originalName}" இணைக்கப்பட்டுள்ளது! இதில் அனைத்து வடிவ மாற்றங்களையும் செய்யலாம்:
• கோப்பு மாற்றம்: "PDF ஆக மாற்று", "Word ஆக மாற்று", "Excel ஆக மாற்று", "MP3 ஆக மாற்று"
• வீடியோ & ஆடியோ: "Video to GIF", "ஆடியோவை பிரி (MP3)", "டிரான்ஸ்கிரிப்ட் எடு"
• சிறப்புக் கருவிகள்: "போலி வரிகளை நீக்கு", "Reverse GIF", "ZIP உருவாக்கு", "அளவைச் சுருக்கு"
• புகைப்படங்கள்: "ஸ்டிக்கர் ஆக்கு", "பின்னணி நீக்கு"`;
      } else if (lang === 'hindi') {
        reply = `आपकी फ़ाइल "${originalName}" जुड़ गई है! आप इन सभी टूल्स का उपयोग कर सकते हैं:
• कन्वर्जन: "PDF / Word / Excel / MP3 / GIF में बदलो"
• स्मार्ट टूल्स: "डुप्लिकेट हटाओ", "ZIP बनाओ", "फ़ाइल कंप्रेस करो"
• विज़ुअल: "स्टिकर बनाओ", "बैकग्राउंड हटाओ", "टेक्स्ट निकालो (OCR)"`;
      } else if (lang === 'malayalam') {
        reply = `നിങ്ങളുടെ ഫയൽ "${originalName}" അറ്റാച്ച് ചെയ്തു! നിങ്ങൾക്ക് ഇവയെല്ലാം ചെയ്യാം:
• മാറ്റങ്ങൾ: "PDF / Word / Excel / MP3 / GIF ആക്കി മാറ്റൂ"
• സ്മാർട്ട് ടൂളുകൾ: "ഡ്യൂപ്ലിക്കേറ്റ് നീക്കുക", "ZIP ഉണ്ടാക്കുക", "ഫയൽ ചുരുക്കുക"
• ചിത്രങ്ങൾ: "സ്റ്റിക്കർ ആക്കുക", "പശ്ചാത്തലം നീക്കുക", "OCR"`;
      } else if (lang === 'telugu') {
        reply = `మీ ఫైల్ "${originalName}" అటాచ్ చేయబడింది! మీరు వీటినన్నింటినీ ఉపయోగించవచ్చు:
• కన్వర్షన్: "PDF / Word / Excel / MP3 / GIF గా మార్చు"
• స్మార్ట్ టూల్స్: "డూప్లికేట్ తొలగించు", "ZIP చేయి", "ఫైల్ కుదించు"
• విజువల్స్: "స్టిక్కర్ చేయి", "బ్యాక్‌గ్రౌండ్ తొలగించు", "OCR"`;
      } else {
        reply = `I have received your file "${originalName}". All 11 Universal Converter studio tools are available:
• Format Conversions: "Convert to PDF / Word / Excel / CSV / MP3 / GIF"
• Media Studio: "Video to GIF", "Extract Audio to MP3", "Audio to Transcript"
• Smart Utilities: "Remove Duplicate Rows", "Reverse GIF", "Create ZIP Archive", "Compress File"
• Visual Studio: "Make Sticker", "Remove Background", "Adjust Brightness / Contrast"`;
      }

      return await sendAndPersist({
        success: true,
        reply,
        fileReceived: true,
        originalName,
        language: lang
      });
    }

    // CASE 4: No file attached and conversational general chat
    let reply = '';
    if (lang === 'tanglish') {
      reply = `Vanakkam! Naan ungaloda MediaVault AI Copilot. ChatGPT mathiri enakku documents (PDF, Word DOCX, Excel XLSX, PPT Slides) ready panna mudiyum, athoda Universal Converter-oda 11 studios conversions-um panna mudiyum!\n\n**Neenga en kitta direct-ah kekalam:**\n• *"Resume ready panni tha PDF-la"*\n• *"Cloud computing pathi project report Word-la create pannu"*\n• *"Monthly budget tracker Excel sheet ready panni kudu"*\n• *"AI technology pathi 12 slides presentation ready pannu"*\n\n**Athoda unga file-ah attach panni:**\n• *"Word to PDF"*, *"PDF to Excel"*, *"Excel deduplicate pannu"*\n• *"Video to GIF"*, *"Extract audio to MP3"*, *"Reverse GIF"*\n• *"Audio-va transcript-ah mathu"*, *"Text to audio narration"*\n• *"Background remove pannu"*, *"Transparent sticker"*, *"Create ZIP"*\n\nEnna seiyanum nu sollunga! 🚀📄✨`;
    } else if (lang === 'tamil') {
      reply = `வணக்கம்! நான் உங்கள் மீடியாவால்ட் ஏஐ உதவியாளர் (MediaVault AI Copilot). தமிழ், English, Tanglish, हिन्दी, മലയാളം, తెలుగు ஆகிய 6 மொழிகளில் செயல்படுவேன்!\n\n**நீங்கள் என்னிடம் கேட்கலாம்:**\n• *"Tech Symposium 2027 போஸ்டர் உருவாக்கு"*\n• *"சாப்ட்வேர் இன்ஜினியர் ரெஸ்யூம் PDF-ல் தயார் செய்து தா"*\n• *"ப்ராஜெக்ட் அறிக்கை வேர்ட் (DOCX) கோப்பாக உருவாக்கு"*\n• *"12 ஸ்லைடுகள் பிரசன்டேஷன் உருவாக்கு"*\n\n**கோப்புகளை இணைத்து:**\n• *"PDF to Word"*, *"Excel duplicate நீக்கு"*, *"Video to GIF"*, *"பின்னணி நீக்கு"*\n\nஉங்களுக்கு என்ன வேண்டும் என்று கூறுங்கள்! 🚀✨`;
    } else if (lang === 'hindi') {
      reply = `नमस्ते! मैं आपका MediaVault AI Copilot हूँ। मैं English, Tanglish, தமிழ், हिन्दी, മലയാളം और తెలుగు — सभी 6 भाषाओं में काम करता हूँ!\n\n**आप मुझसे कह सकते हैं:**\n• *"Tech Symposium 2027 पोस्टर बनाओ"*\n• *"Software Engineer resume PDF में बनाओ"*\n• *"Project report Word DOCX में तैयार करो"*\n• *"Light theme / Dark theme में बदलो"*\n\nआज क्या बनाना है? 🚀✨`;
    } else if (lang === 'malayalam') {
      reply = `നമസ്കാരം! ഞാൻ നിങ്ങളുടെ MediaVault AI Copilot ആണ്. English, Tanglish, தமிழ், हिन्दी, മലയാളം, తెలుగు എന്നീ 6 ഭാഷകളിൽ ഞാൻ പ്രവർത്തിക്കുന്നു!\n\n**നിങ്ങൾക്ക് എന്നോട് ചോദിക്കാം:**\n• *"Tech Symposium 2027 പോസ്റ്റർ ഉണ്ടാക്കൂ"*\n• *"Software Engineer resume PDF-ൽ തയ്യാറാക്കൂ"*\n• *"Project report Word DOCX ആക്കി ഉണ്ടാക്കൂ"*\n• *"Light theme / Dark theme ആക്കി മാറ്റൂ"*\n\nഇന്ന് എന്താണ് ചെയ്യേണ്ടത്? 🚀✨`;
    } else if (lang === 'telugu') {
      reply = `నమస్కారం! నేను మీ MediaVault AI Copilot. English, Tanglish, தமிழ், हिन्दी, മലയാളം మరియు తెలుగు — ఈ 6 భాషల్లోనూ పనిచేస్తాను!\n\n**మీరు నన్ను అడగవచ్చు:**\n• *"Tech Symposium 2027 పోస్టర్ చేయి"*\n• *"Software Engineer resume PDF లో తయారు చేయి"*\n• *"Project report Word DOCX లో రూపొందించు"*\n• *"Light theme / Dark theme కి మార్చు"*\n\nఈరోజు నేను మీకు ఎలా సహాయం చేయగలను? 🚀✨`;
    } else {
      reply = `Hello! I am your MediaVault AI Copilot. Just like ChatGPT, I can create complete documents (PDF, Word DOCX, Excel XLSX, PPT Slides) from scratch, as well as execute all 11 Universal Converter studio tools directly from chat!\n\n**You can ask me to:**\n• *"Create a Full Stack Developer resume in PDF"*\n• *"Create a project report in Word (DOCX)"*\n• *"Create a monthly budget tracker in Excel (XLSX)"*\n• *"Create a 12-slide presentation in PPT"*\n\n**Or attach any file to:**\n• Convert PDF to Word/Excel/HTML/Images\n• Convert Word to PDF/Excel/Audio\n• Clean duplicate rows in Excel\n• Convert Video to GIF or Extract Audio to MP3\n• Reverse GIF animation or create Stickers\n• Compress files or bundle into ZIP archives\n\nWhat would you like me to do today? 🚀📄✨`;
    }

    return await sendAndPersist({
      success: true,
      reply,
      requiresFile: false,
      language: lang
    });
  } catch (err) {
    next(err);
  }
}

export async function handleAssistantTts(req, res, next) {
  try {
    const text = req.body?.text || '';
    const lang = req.body?.lang || 'en-IN';
    if (!String(text).trim()) {
      return res.status(400).json({ success: false, message: 'Text is required for speech synthesis.' });
    }

    const result = await ttsService.synthesizeSpeech(text, lang);
    res.set({
      'Content-Type': result.contentType,
      'Content-Length': String(result.buffer.length),
      'Cache-Control': 'private, max-age=300',
      'X-TTS-Voices': result.voices.join(',')
    });
    return res.send(result.buffer);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ success: false, message: err.message });
    }
    return next(err);
  }
}

export async function getAssistantHistory(req, res, next) {
  try {
    const userId = req.user.id;
    const msgRes = await query(
      `SELECT id, sender, text, attachment, operation, preview_url, download_url,
              out_filename, out_ext, file_size, file_id, studio_template, metadata, created_at
       FROM assistant_messages
       WHERE user_id = $1
       ORDER BY id ASC`,
      [userId]
    );

    const stateRes = await query(
      `SELECT poster_state, poster_template, updated_at
       FROM assistant_state
       WHERE user_id = $1`,
      [userId]
    );

    const messages = msgRes.rows.map((r) => ({
      id: `db-${r.id}`,
      sender: r.sender,
      text: r.text || '',
      attachment: r.attachment || null,
      operation: r.operation || null,
      previewUrl: r.preview_url || null,
      downloadUrl: r.download_url || null,
      outFilename: r.out_filename || null,
      outExt: r.out_ext || null,
      size: r.file_size ? Number(r.file_size) : null,
      fileId: r.file_id || null,
      studioTemplate: r.studio_template || null,
      metadata: r.metadata || {},
      timestamp: r.created_at
        ? new Date(r.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '',
      createdAt: r.created_at
    }));

    const stateRow = stateRes.rows[0] || null;
    return res.json({
      success: true,
      messages,
      posterState: stateRow?.poster_state || null,
      posterTemplate: stateRow?.poster_template || null
    });
  } catch (err) {
    return next(err);
  }
}

export async function clearAssistantHistory(req, res, next) {
  try {
    const userId = req.user.id;
    await query('DELETE FROM assistant_messages WHERE user_id = $1', [userId]);
    await query('DELETE FROM assistant_state WHERE user_id = $1', [userId]);
    return res.json({ success: true, message: 'Chat history cleared.' });
  } catch (err) {
    return next(err);
  }
}

export async function handleAssistantStt(req, res, next) {
  const audioPath = req.file?.path;
  try {
    if (!audioPath || !fs.existsSync(audioPath)) {
      return res.status(400).json({ success: false, message: 'No audio recording received.' });
    }
    const lang = String(req.body?.lang || 'en-IN').toLowerCase();
    const mappedLang = lang === 'tanglish' ? 'en-IN' : lang;

    const result = await conversionService.runWhisperTranscription(audioPath, mappedLang, { fastMode: true });
    const transcript = (result?.text || '').trim();
    if (!transcript) {
      return res.status(422).json({
        success: false,
        message: 'Could not detect clear speech. Please speak a bit louder and try again.'
      });
    }

    return res.json({
      success: true,
      transcript,
      engine: 'whisper-local'
    });
  } catch (err) {
    return next(err);
  } finally {
    if (audioPath && fs.existsSync(audioPath)) {
      try { fs.unlinkSync(audioPath); } catch {}
    }
  }
}

