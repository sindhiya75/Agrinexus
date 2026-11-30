import React, { useState, useRef } from 'react';
import {
  Send,
  Loader2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Database,
  Calculator,
  Compass,
  Info,
  Camera,
  X,
  HelpCircle
} from 'lucide-react';
import { agentChatApi } from '../services/api';
import { AgentChatResponse, DataCitation } from '../types/agent';
import { Farm } from '../types/farm';
import { useAuth } from '../context/AuthContext';
import { MarkdownContent } from './MarkdownContent';

interface AgentMentorChatProps {
  farms: Farm[];
  selectedFarmId: string;
  selectedFieldId?: string;
  language?: 'en' | 'ta';
  customLat: string;
  customLng: string;
  customArea: string;
}

interface MessageItem {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  data?: AgentChatResponse;
  imagePreview?: string;
}

export const AgentMentorChat: React.FC<AgentMentorChatProps> = ({
  selectedFarmId,
  selectedFieldId,
  language = 'en',
  customLat,
  customLng,
  customArea,
}) => {
  const { isAuthenticated } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initialGreeting = language === 'ta'
    ? 'வணக்கம்! நான் உங்கள் அக்ரிநெக்ஸஸ் விவசாய வழிகாட்டி. உங்கள் பயிர்கள், மண் பரிசோதனை, உரப் பரிந்துரைகள், வானிலை, பாசனம் மற்றும் பூச்சி-நோய் தடுப்பு குறித்த எந்தக் கேள்வியையும் என்னிடம் கேட்கலாம்.'
    : 'Hello! I am your AgriNexus AI Farming Mentor. Ask any question about your farm parcels, crops, soil health, fertilizer scheduling, water deficits, foliar diseases, or farm budgets.';

  const [messages, setMessages] = useState<MessageItem[]>([
    {
      id: 'init-1',
      sender: 'agent',
      text: initialGreeting,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);
  const [attachedImage, setAttachedImage] = useState<string | null>(null);

  const samplePromptsEn = [
    'What farming tasks are priority this week?',
    'Which crops are best suited for my soil?',
    'Calculate my 7-day irrigation deficit',
    'How much fertilizer (Urea & DAP) should I apply for rice?',
    'Why are tomato leaves turning yellow with brown spots?',
  ];

  const samplePromptsTa = [
    'இந்த வாரம் செய்ய வேண்டிய முக்கியமான பணிகள் என்ன?',
    'என் மண்ணிற்கு ஏற்ற பயிர்கள் எவை?',
    '7 நாட்களுக்கான பாசன நீர் தேவை எவ்வளவு?',
    'நெல் பயிருக்கு எவ்வளவு உரம் இட வேண்டும்?',
    'தக்காளி இலை கருகல் நோயைக் கட்டுப்படுத்துவது எப்படி?',
  ];

  const samplePrompts = language === 'ta' ? samplePromptsTa : samplePromptsEn;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (JPG, PNG).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setAttachedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const clearAttachedImage = () => {
    setAttachedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    let text = (textToSend || inputPrompt).trim();
    if (!text && !attachedImage) return;
    if (loading) return;

    if (!text && attachedImage) {
      text = language === 'ta'
        ? 'இந்த பயிர் இலையின் புகைப்படத்தை ஆய்வு செய்து நோய் மற்றும் தீர்வைக் கூறவும்.'
        : 'Please analyze this crop leaf image for pests or diseases and recommend treatment.';
    }

    const userMsg: MessageItem = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      imagePreview: attachedImage || undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputPrompt('');
    const imagePayload = attachedImage;
    clearAttachedImage();
    setLoading(true);

    try {
      const res = await agentChatApi({
        message: text,
        farm_id: selectedFarmId || undefined,
        field_id: selectedFieldId || undefined,
        language: language,
        image_base64: imagePayload || undefined,
        latitude: customLat ? parseFloat(customLat) : undefined,
        longitude: customLng ? parseFloat(customLng) : undefined,
        area_hectares: customArea ? parseFloat(customArea) : 1.0,
      });

      const agentMsg: MessageItem = {
        id: `a-${Date.now()}`,
        sender: 'agent',
        text: res.reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        data: res,
      };

      setMessages((prev) => [...prev, agentMsg]);
    } catch (err: any) {
      const isAuthError = err?.message?.toLowerCase().includes('authenticated');
      const errorMsg: MessageItem = {
        id: `err-${Date.now()}`,
        sender: 'agent',
        text: isAuthError
          ? (language === 'ta'
              ? 'அங்கீகாரம் தேவை: உங்கள் பண்ணை மற்றும் நில விவரங்களை அணுக உள்நுழையவும்.'
              : 'Authentication required: Please sign in or register to query your private saved farm holdings.')
          : `Error: ${err?.message || 'Failed to communicate with agricultural reasoning agent.'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const getCitationBadge = (c: DataCitation) => {
    if (c.data_type === 'Retrieved Data') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-sky-50 text-sky-800 border border-sky-200">
          <Database className="w-2.5 h-2.5 text-sky-600" /> Data
        </span>
      );
    }
    if (c.data_type === 'Calculated Value') {
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-emerald-800 border border-emerald-200">
          <Calculator className="w-2.5 h-2.5 text-emerald-700" /> Calc
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-purple-50 text-purple-800 border border-purple-200">
        <Cpu className="w-2.5 h-2.5 text-purple-600" /> Model
      </span>
    );
  };

  return (
    <div className="flex flex-col h-[640px] font-sans">
      {/* Guest Mode Indicator */}
      {!isAuthenticated && (
        <div className="mx-4 mt-3 px-3 py-2 bg-amber-50 border border-amber-200/80 rounded-xl text-amber-900 text-xs flex items-center gap-2">
          <Info className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>Guest Mode:</strong> Answering with general agro-climatic intelligence. <strong>Sign in</strong> using the button in the top navigation to link your registered farm parcels and boundaries.
          </span>
        </div>
      )}

      {/* Messages Stream */}
      <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-3">
        {messages.map((m) => {
          const isAgent = m.sender === 'agent';
          const hasTrace = isAgent && m.data && m.data.tools_executed.length > 0;
          const isExpanded = expandedTraceId === m.id;
          const hasClarification =
            isAgent &&
            m.data?.clarification?.needs_clarification &&
            (m.data.clarification.suggested_options?.length ?? 0) > 0;

          return (
            <div
              key={m.id}
              className={`flex flex-col ${isAgent ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl p-3.5 text-xs sm:text-sm leading-relaxed ${
                  isAgent
                    ? 'bg-white border border-[#cfe2d5] text-neutral-900 shadow-2xs'
                    : 'bg-forest-700 text-white font-medium'
                }`}
              >
                {/* Uploaded Leaf Image Preview in Chat */}
                {m.imagePreview && (
                  <div className="mb-2">
                    <img
                      src={m.imagePreview}
                      alt="Uploaded crop leaf"
                      className="max-h-48 rounded-lg object-cover border border-white/20 shadow-xs"
                    />
                  </div>
                )}

                {isAgent ? (
                  <MarkdownContent content={m.text} />
                ) : (
                  <div className="whitespace-pre-wrap">{m.text}</div>
                )}

                {/* Interactive Clarification Chips */}
                {hasClarification && m.data?.clarification && (
                  <div className="mt-3 pt-2.5 border-t border-[#cfe2d5] space-y-2">
                    <div className="text-[11px] font-semibold text-forest-900 flex items-center gap-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-forest-700" />
                      <span>
                        {m.data.clarification.clarification_question ||
                          (language === 'ta' ? 'தேர்ந்தெடுக்கவும்:' : 'Please clarify your requirement:')}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {m.data.clarification.suggested_options.map((opt, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSendMessage(opt)}
                          disabled={loading}
                          className="text-xs px-2.5 py-1 rounded-lg bg-forest-50 hover:bg-forest-100 text-forest-900 border border-forest-300 font-medium transition-all shadow-2xs hover:border-forest-500 text-left active:scale-95"
                        >
                          👉 {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div
                  className={`text-[10px] mt-1.5 text-right font-mono ${
                    isAgent ? 'text-neutral-400' : 'text-forest-200'
                  }`}
                >
                  {m.timestamp}
                </div>
              </div>

              {/* Collapsible Execution Trace */}
              {hasTrace && m.data && (
                <div className="w-full max-w-[85%] mt-1.5">
                  <button
                    onClick={() => setExpandedTraceId(isExpanded ? null : m.id)}
                    className="flex items-center gap-1 text-[11px] text-forest-800 hover:text-forest-950 font-medium transition-colors py-1 px-2.5 rounded-lg bg-[#eef5f0] border border-[#cfe2d5]"
                  >
                    <Compass className="w-3 h-3 text-forest-600" />
                    <span>Reasoning trace ({m.data.tools_executed.length} tools)</span>
                    {isExpanded ? <ChevronUp className="w-3 h-3 ml-0.5" /> : <ChevronDown className="w-3 h-3 ml-0.5" />}
                  </button>

                  {isExpanded && (
                    <div className="mt-1.5 p-3 rounded-xl bg-[#f4f9f6] border border-[#cfe2d5] space-y-2 text-xs">
                      <div>
                        <span className="text-[11px] font-semibold text-neutral-700">Intent:</span>{' '}
                        <span className="font-mono text-neutral-900 text-[11px]">{m.data.detected_intent}</span>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {m.data.tools_executed.map((t) => (
                          <span
                            key={t}
                            className="px-2 py-0.5 rounded bg-white border border-[#cfe2d5] text-forest-800 font-mono text-[10px]"
                          >
                            {t}
                          </span>
                        ))}
                      </div>

                      {m.data.data_citations && m.data.data_citations.length > 0 && (
                        <div className="pt-2 border-t border-[#cfe2d5] space-y-1">
                          <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider block">
                            Citations
                          </span>
                          <div className="space-y-1">
                            {m.data.data_citations.map((c: DataCitation, idx: number) => (
                              <div key={idx} className="flex items-center justify-between text-[11px] p-1.5 rounded bg-white border border-[#cfe2d5]">
                                <span className="font-medium text-neutral-800 truncate mr-2">{c.source}</span>
                                {getCitationBadge(c)}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-neutral-600 p-2">
            <Loader2 className="w-4 h-4 animate-spin text-forest-700" />
            <span>
              {language === 'ta'
                ? 'பண்ணைத் தரவை பகுப்பாய்வு செய்து பதிலைத் தயாரிக்கிறது...'
                : 'Analyzing farm telemetry, soil metrics, and formulating response...'}
            </span>
          </div>
        )}
      </div>

      {/* Suggested Prompts */}
      <div className="px-4 py-2 border-t border-[#cfe2d5] bg-[#f8fbf9] flex flex-wrap gap-1.5">
        {samplePrompts.map((prompt, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(prompt)}
            disabled={loading}
            className="text-[11px] px-2.5 py-1 rounded-full bg-[#e8f2eb] hover:bg-[#d8e9dc] text-forest-900 border border-[#cfe2d5] transition-colors disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Attached Image Preview Bar */}
      {attachedImage && (
        <div className="px-3 py-2 bg-emerald-50/70 border-t border-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img
              src={attachedImage}
              alt="Leaf to analyze"
              className="w-10 h-10 object-cover rounded-md border border-emerald-300"
            />
            <div className="text-xs text-emerald-950">
              <span className="font-medium block">Crop leaf photo ready for analysis</span>
              <span className="text-[10px] text-emerald-700">Will be analyzed for foliar pests & diseases</span>
            </div>
          </div>
          <button
            onClick={clearAttachedImage}
            className="p-1 rounded-full hover:bg-emerald-200/50 text-emerald-800 transition-colors"
            title="Remove photo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Input Bar */}
      <div className="p-3 border-t border-[#cfe2d5] bg-[#f4f9f6]">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          {/* Hidden Image Input */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageChange}
            accept="image/*"
            className="hidden"
          />

          {/* Photo Upload Button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading}
            className={`p-2.5 rounded-lg border transition-colors shadow-2xs ${
              attachedImage
                ? 'bg-emerald-100 border-emerald-400 text-emerald-800'
                : 'bg-white border-[#cfe2d5] text-neutral-600 hover:text-forest-700 hover:bg-forest-50'
            }`}
            title="Upload crop leaf photo for disease diagnosis"
            aria-label="Upload leaf photo"
          >
            <Camera className="w-4 h-4" />
          </button>

          <input
            type="text"
            placeholder={
              language === 'ta'
                ? 'பயிர், மண், உரம், பூச்சி அல்லது உங்கள் பண்ணை பற்றி கேளுங்கள்...'
                : attachedImage
                ? 'Optional notes about leaf symptoms (or press send)...'
                : 'Ask ANY natural language farming question...'
            }
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            disabled={loading}
            className="flex-1 bg-white border border-[#cfe2d5] text-xs text-neutral-900 rounded-lg px-3 py-2.5 focus:outline-none focus:border-forest-600 placeholder-neutral-400 shadow-2xs"
          />

          <button
            type="submit"
            disabled={(!inputPrompt.trim() && !attachedImage) || loading}
            className="p-2.5 bg-forest-700 hover:bg-forest-800 text-white rounded-lg transition-colors disabled:opacity-40 shadow-xs flex items-center justify-center"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
export default AgentMentorChat;
