import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AICaptionMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  captions?: string[]; // Extracted individual captions for easy one-tap copy
}

const STORAGE_KEY = '@vsm_ai_caption_chat_history_v1';

// Preset suggestions to help villagers get started quickly
export const QUICK_PROMPT_SUGGESTIONS = [
  '👋 Say hello & what can you do?',
  '🌾 Festival greetings for Pongal / Diwali in Tamil & English',
  '⚠️ Report broken street light / road damage politely',
  '🎉 Village sports / Kabaddi tournament announcement',
  '📢 Grama Sabha meeting notice for ward members',
];

/**
 * Load chat messages from local device storage (AsyncStorage)
 */
export async function loadChatHistory(): Promise<AICaptionMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (error) {
    console.error('Failed to load AI caption chat history:', error);
    return [];
  }
}

/**
 * Save chat messages to local device storage (AsyncStorage)
 */
export async function saveChatHistory(messages: AICaptionMessage[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  } catch (error) {
    console.error('Failed to save AI caption chat history:', error);
  }
}

/**
 * Clear chat history from local storage
 */
export async function clearChatHistory(): Promise<void> {
  try {
    await AsyncStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Failed to clear AI caption chat history:', error);
  }
}

/**
 * Check if the user message is asking for captions/post ideas
 */
function isCaptionRequest(prompt: string): boolean {
  const p = prompt.toLowerCase();
  const captionKeywords = [
    'caption',
    'captions',
    'post',
    'hashtag',
    'status',
    'quote',
    'tamil caption',
    'give me',
    'write for',
    'options',
    'more',
    'suggest',
    'headline',
  ];
  return captionKeywords.some((k) => p.includes(k));
}

/**
 * Fallback generator for smart village chat / captions when offline or without Gemini API key.
 */
function generateLocalVillageResponse(
  userPrompt: string,
  villageName: string = 'Chinnalapatti'
): { text: string; captions?: string[] } {
  const lower = userPrompt.toLowerCase().trim();

  // 1. Casual greetings & normal chat check
  if (
    lower === 'hi' ||
    lower === 'hello' ||
    lower === 'hey' ||
    lower === 'vanakkam' ||
    lower.startsWith('hi ') ||
    lower.startsWith('hello ') ||
    lower === 'how are you' ||
    lower === 'who are you'
  ) {
    return {
      text: `Vanakkam! 🙏 Hello! I am your AI assistant for ${villageName}. How are you doing today? You can chat with me normally, ask questions, or ask me for catchy post captions anytime! ✨`,
    };
  }

  if (lower.includes('thank') || lower.includes('thanks') || lower.includes('nandri')) {
    return {
      text: `You are most welcome! 😊 Always happy to help our ${villageName} community. Feel free to chat with me or ask for more captions anytime! 🌾`,
    };
  }

  // 2. If user specifically asks for captions or post topics
  let options: string[] = [];

  if (lower.includes('light') || lower.includes('street') || lower.includes('road') || lower.includes('water') || lower.includes('pipe') || lower.includes('issue') || lower.includes('damage')) {
    options = [
      `⚠️ Attention Panchayat Council: Issue near our ward in ${villageName}. Kindly inspect and resolve at the earliest for residents' safety! 🙏 #VillageCivicIssue #${villageName}Panchayat #CommunityAlert`,
      `📢 Urgent Community Alert: Please note this issue in ${villageName}. Requesting ward members to take care and authorities to take swift action. 🚜🛠️`,
      `நமது சின்னாளப்பட்டி பகுதியில் இந்த பிரச்சனை ஏற்பட்டுள்ளது. சம்பந்தப்பட்ட அதிகாரிகள் உடனடியாக நடவடிக்கை எடுக்க வேண்டுகிறோம்! 🙏🌾`,
    ];
  } else if (lower.includes('pongal') || lower.includes('diwali') || lower.includes('festival') || lower.includes('temple') || lower.includes('kovil') || lower.includes('thiruvizha')) {
    options = [
      `🎉✨ Hearty Festival Greetings to all my dear ${villageName} family and friends! May this sacred celebration bring peace, joy, and bountiful harvest! 🌾🪔 #VillageFestivals #சின்னாளப்பட்டி #${villageName}Gramam #TraditionAndUnity`,
      `நமது சின்னாளப்பட்டி கிராமத்தின் அன்பு சொந்தங்கள் அனைவருக்கும் மனமார்ந்த திருவிழா / பண்டிகை நல்வாழ்த்துகள்! 🌟🙏 அமைதியும் மகிழ்ச்சியும் நிலைக்கட்டும்! 🌸 #சின்னாளப்பட்டி`,
      `Celebrating tradition, brotherhood, and joy together at ${villageName}! Wishing all families endless health and prosperity! 🎊🥁🕊️`,
    ];
  } else if (lower.includes('sport') || lower.includes('kabaddi') || lower.includes('cricket') || lower.includes('tournament') || lower.includes('match') || lower.includes('win')) {
    options = [
      `🏆 Match Day Excitement in ${villageName}! Great energy from all our village youths. Village unity and sportsmanship shines brightest! 🏏🤼‍♂️🔥 #VillageSports #YouthPower #சின்னாளப்பட்டி`,
      `நமது சின்னாளப்பட்டி கிராமத்து இளைஞர்களின் மாபெரும் விளையாட்டுப் போட்டி! திறமையும் ஒற்றுமையும் மிளிர்கிறது! 🥇💪 வாழ்த்துகள்! 💥`,
      `Cheering for our champions in ${villageName}! Proud of our rising stars making our village proud every single day! 🌟👏`,
    ];
  } else if (lower.includes('farmer') || lower.includes('harvest') || lower.includes('paddy') || lower.includes('agri') || lower.includes('rain') || lower.includes('crop')) {
    options = [
      `🌾 Bountiful harvest season in ${villageName}! Saluting our hardworking farmers whose sweat feeds the entire nation with pride and honor. 🚜☀️💚 #ProudFarmers #GreenGramam #சின்னாளப்பட்டி`,
      `உழவர் பெருமக்களின் உழைப்பால் செழிக்கும் நமது சின்னாளப்பட்டி கிராமம்! அனைவருக்கும் இனிய அறுவடை நல்வாழ்த்துகள்! 🌾🌱🙏`,
      `Golden fields and fresh morning breeze in ${villageName}! Blessed to belong to this beautiful soil. 🌿🌾✨`,
    ];
  } else if (isCaptionRequest(lower)) {
    options = [
      `🌟 Sharing with my beloved ${villageName} community: "${userPrompt}". Let us stay connected and help our village grow stronger together! 🌾🤝 #சின்னாளப்பட்டி #${villageName}Gramam #VillageSocialMedia`,
      `நமது சின்னாளப்பட்டி கிராம சொந்தங்களுக்கு வணக்கம்! "${userPrompt}" - உங்கள் கருத்துகளையும் ஆதரவையும் பகிர்ந்து கொள்ளுங்கள்! 💬🌾`,
      `Important update for ${villageName} residents: ${userPrompt}. Let's work together for the betterment of our village! 🚀🏡✨`,
    ];
  } else {
    // Default friendly conversational response
    return {
      text: `Got it! I understand: "${userPrompt}".\n\nIf you want captions for this to share on your feed, just tell me "give me captions for this" or ask me anything else about ${villageName}! 😊🌾`,
    };
  }

  return {
    text: `Here are 3 tailored captions for you in English & Tamil! Tap Copy on the one you like:`,
    captions: options,
  };
}

/**
 * Call Gemini API with conversational context (multi-turn history).
 * Handles both normal chatting and 3-caption generation when requested.
 */
export async function generateAICaptions(
  userPrompt: string,
  villageName: string = 'Chinnalapatti',
  chatHistory: AICaptionMessage[] = []
): Promise<{ text: string; captions?: string[] }> {
  const apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

  if (!apiKey || apiKey.trim() === '') {
    // Graceful offline intelligent local fallback
    return generateLocalVillageResponse(userPrompt, villageName);
  }

  try {
    const systemPrompt = `You are a friendly, helpful, and culturally respectful AI Assistant for a rural Tamil village community social media app in Chinnalapatti (சின்னாளப்பட்டி), Dindigul District, Tamil Nadu, India.

CRITICAL TAMIL SPELLING & PRONUNCIATION RULE:
- The town name Chinnalapatti in Tamil MUST ALWAYS be spelled strictly as "சின்னாளப்பட்டி".
- NEVER spell it as "சின்னலம்பட்டி", "சின்னாளம்பட்டி", "சின்னம்பட்டி", or any other variant.
- In every Tamil sentence or hashtag, write ONLY "சின்னாளப்பட்டி".

CONVERSATIONAL RULES:
1. For NORMAL chat (greetings like "hi", "hello", "vanakkam", "how are you", questions, follow-ups):
   Respond warmly and conversationally in English, Tamil (தமிழ்), or Tanglish. Do NOT generate caption blocks unless asked.

2. ONLY WHEN ASKED FOR CAPTIONS, POSTS, OR HASHTAGS:
   Provide exactly 3 diverse caption options formatted strictly as:
   CAPTION 1: [Short, energetic caption with emojis and hashtags like #சின்னாளப்பட்டி #Chinnalapatti]
   CAPTION 2: [Respectful, informative English caption for civic announcements, issues, or celebrations]
   CAPTION 3: [Pure, natural Tamil தமிழ் caption expressing village pride, using the exact spelling சின்னாளப்பட்டி]

IMPORTANT: Do not put bracketed category notes like "[Respectful English]" inside the caption text itself. Provide only the clean caption text ready to be copied and posted.`;

    // Build multi-turn context (last 6 messages for fast and relevant memory)
    const recentHistory = chatHistory.slice(-6).map((msg) => ({
      role: msg.sender === 'user' ? 'user' : 'model',
      parts: [
        {
          text: msg.captions && msg.captions.length > 0
            ? `${msg.text}\n${msg.captions.map((c, i) => `CAPTION ${i + 1}: ${c}`).join('\n')}`
            : msg.text,
        },
      ],
    }));

    const contents = [
      { role: 'user', parts: [{ text: systemPrompt }] },
      { role: 'model', parts: [{ text: `Understood! I will chat naturally and warmly with villagers of ${villageName}, and generate 3 formatted copy-ready captions whenever requested.` }] },
      ...recentHistory,
      { role: 'user', parts: [{ text: userPrompt }] },
    ];

    // Try models in order of speed and stability
    const candidateModels = [
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
      'gemini-2.5-flash',
    ];

    let candidateText: string | undefined;

    for (const model of candidateModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey.trim()}`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 600,
            },
          }),
        });

        if (res.ok) {
          const data = await res.json();
          candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (candidateText) {
            break; // Successfully got response
          }
        } else {
          console.warn(`Model ${model} returned status ${res.status}, trying next fallback...`);
        }
      } catch (e) {
        console.warn(`Fetch error for model ${model}:`, e);
      }
    }

    if (!candidateText) {
      return generateLocalVillageResponse(userPrompt, villageName);
    }

    // Check if the response contains CAPTION 1, 2, 3
    const captionMatches = candidateText.match(/CAPTION\s*\d*:\s*([\s\S]*?)(?=(CAPTION\s*\d*:|$))/gi);

    if (captionMatches && captionMatches.length > 0) {
      const extractedCaptions = captionMatches
        .map((item) => {
          let cleaned = item.replace(/CAPTION\s*\d*:\s*/i, '').trim();
          // Remove any leading brackets like [Short & catchy...] or [Respectful English...]
          cleaned = cleaned.replace(/^\[.*?\]\s*/i, '').trim();
          return cleaned;
        })
        .filter((c) => c.length > 0);

      // Extract any intro text preceding CAPTION 1
      const introIndex = candidateText.search(/CAPTION\s*\d*:/i);
      const introText = introIndex > 0 ? candidateText.substring(0, introIndex).trim() : 'Here are 3 captions for your post:';

      return {
        text: introText || 'Here are 3 tailored captions for your post:',
        captions: extractedCaptions,
      };
    }

    // Normal conversational response (e.g. for "hi", "how are you", questions, etc.)
    return {
      text: candidateText.trim(),
    };
  } catch (err) {
    console.warn('Error calling Gemini API, using local fallback:', err);
    return generateLocalVillageResponse(userPrompt, villageName);
  }
}
