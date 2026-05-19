import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import { Send, User, Bot, Trash2, Mic, MicOff, Loader2, Plus, Sparkles, Code2, Globe, HelpCircle, Layout, Server, Zap, Database, Palette, Bug, Copy, Pencil, Check, X, ThumbsUp, ThumbsDown } from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  feedback?: "up" | "down" | null;
  modelName?: string;
}

const STARTER_PROMPTS = [
  {
    icon: <Sparkles size={18} className="text-amber-500" />,
    title: "Project Insight",
    prompt: "Tell me about this internship project and the technologies used.",
  },
  {
    icon: <Code2 size={18} className="text-blue-500" />,
    title: "Coding Help",
    prompt: "How can I integrate Gemini AI into a React application step-by-step?",
  },
  {
    icon: <Layout size={18} className="text-pink-500" />,
    title: "Tailwind Magic",
    prompt: "Show me how to build a responsive card layout using Tailwind CSS utility classes.",
  },
  {
    icon: <Server size={18} className="text-indigo-500" />,
    title: "API Mastery",
    prompt: "Explain how the Express server proxies requests to the Gemini API securely.",
  },
  {
    icon: <Zap size={18} className="text-yellow-400" />,
    title: "Vite Velocity",
    prompt: "Why is Vite significantly faster than traditional bundlers for modern web development?",
  },
  {
    icon: <Database size={18} className="text-cyan-500" />,
    title: "Backend Logic",
    prompt: "How do I handle server-side errors in an Express API for a perfect user experience?",
  },
  {
    icon: <Globe size={18} className="text-emerald-500" />,
    title: "Universal Wisdom",
    prompt: "Explain the concept of quantum entanglement using a witty metaphor.",
  },
  {
    icon: <Palette size={18} className="text-orange-500" />,
    title: "AI Philosophy",
    prompt: "If you had a favorite digital color, which hex code would it be and what's the logic?",
  },
  {
    icon: <Bug size={18} className="text-red-500" />,
    title: "Debug Mode",
    prompt: "What are the first 3 steps I should take when my React component isn't rendering properly?",
  },
  {
    icon: <HelpCircle size={18} className="text-purple-500" />,
    title: "General FAQ",
    prompt: "What are some common challenges developers face with full-stack apps today?",
  },
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem("chat_history");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return parsed.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp)
        }));
      } catch (e) {
        console.error("Failed to parse chat history", e);
      }
    }
    return [
      {
        id: "1",
        role: "assistant",
        content: "Hi there! How can I assist you today?",
        timestamp: new Date(),
      },
    ];
  });
  const [input, setInput] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>(() => {
    const saved = localStorage.getItem("chat_suggestions");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [selectedModel, setSelectedModel] = useState("gemini-3-flash-preview");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      if (recognitionRef.current) {
        setIsListening(true);
        recognitionRef.current.start();
      } else {
        alert("Speech recognition is not supported in this browser.");
      }
    }
  };

  useEffect(() => {
    localStorage.setItem("chat_history", JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem("chat_suggestions", JSON.stringify(suggestions));
  }, [suggestions]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e?: React.FormEvent, suggestion?: string) => {
    e?.preventDefault();
    const finalInput = suggestion || input;
    if (!finalInput.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: finalInput,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setSuggestions([]);
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          message: finalInput, 
          model: selectedModel,
          history: messages.slice(-10) // Send last 10 messages for context
        }),
      });

      const contentType = response.headers.get("content-type");
      if (!response.ok) {
        let errorMessage = "Failed to get response";
        if (contentType && contentType.includes("application/json")) {
          const errorData = await response.json();
          errorMessage = errorData.error || errorMessage;
        }
        throw new Error(errorMessage);
      }

      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Received unexpected response format from server (expected JSON)");
      }

      const data = await response.json();
      
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: data.text,
        timestamp: new Date(),
        modelName: selectedModel,
      };

      setMessages((prev) => [...prev, assistantMessage]);
      if (data.suggestions && Array.isArray(data.suggestions)) {
        setSuggestions(data.suggestions);
      }
    } catch (error: any) {
      console.error(error);
      let content = "Sorry, I had trouble processing that request. Please try again.";
      
      const errorMsg = error.message?.toLowerCase() || "";
      if (errorMsg.includes("high demand") || errorMsg.includes("503") || errorMsg.includes("overloaded")) {
        content = "The AI model is currently under high demand. You can try again in a few seconds, or switch to a different model from the selector above.";
      } else if (errorMsg.includes("429") || errorMsg.includes("rate limit")) {
        content = "Rate limit reached. Please wait a moment before sending another message.";
      } else if (errorMsg.includes("api key")) {
        content = "There was an issue with the API key configuration. Please check the Secrets panel.";
      }

      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: "1",
        role: "assistant",
        content: "Chat cleared. How can I help you now?",
        timestamp: new Date(),
      },
    ]);
    setSuggestions([]);
  };

  const deleteMessage = (id: string) => {
    setMessages(prev => prev.filter(msg => msg.id !== id));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      // Optional: Add a toast notification here
    });
  };

  const startEditing = (id: string, content: string) => {
    setEditingMessageId(id);
    setEditingContent(content);
  };

  const saveEdit = (id: string) => {
    setMessages(prev => prev.map(msg => 
      msg.id === id ? { ...msg, content: editingContent } : msg
    ));
    setEditingMessageId(null);
    setEditingContent("");
  };

  const cancelEdit = () => {
    setEditingMessageId(null);
    setEditingContent("");
  };

  const handleFeedback = (id: string, feedback: "up" | "down") => {
    setMessages(prev => prev.map(msg => {
      if (msg.id === id) {
        // Toggle feedback if same icon is clicked
        const newFeedback = msg.feedback === feedback ? null : feedback;
        return { ...msg, feedback: newFeedback };
      }
      return msg;
    }));
  };

  return (
    <div className="flex flex-col h-screen bg-[#FDFCFB] font-sans text-[#1A1A1A]">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-white border-b border-[#E5E5E5] sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#1A1A1A] rounded-xl flex items-center justify-center">
            <Bot size={22} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight leading-none uppercase">AI CHATBOT</h1>
            <span className="text-[10px] text-[#8E8E8E] font-mono uppercase tracking-widest mt-1 block">Project v1.0</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={clearChat}
            className="flex items-center gap-2 px-3 py-1.5 bg-[#1A1A1A] text-white rounded-lg text-[12px] font-medium transition-all active:scale-95 hover:bg-[#333333]"
            title="New Chat Session"
          >
            <Plus size={16} />
            <span className="hidden sm:inline">New Chat</span>
          </button>
          <div className="w-[1px] h-6 bg-[#E5E5E5] mx-1" />
          <div className="relative group">
            <select 
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="text-[12px] font-bold bg-[#F5F5F5] border border-[#E5E5E5] rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-[#1A1A1A]/10 appearance-none pr-10 cursor-pointer text-[#1A1A1A] transition-all hover:bg-white hover:shadow-sm"
              title="Select AI Model"
            >
              <option value="gemini-3-flash-preview">Gemini 3 Flash (Fast & Clever)</option>
              <option value="gemini-1.5-flash">Gemini 1.5 Flash (Lightweight)</option>
              <option value="gemini-1.5-pro">Gemini 1.5 Pro (Deep Reasoning)</option>
            </select>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-40">
              <Zap size={14} className={selectedModel.includes('flash') ? 'text-amber-500 fill-amber-500' : 'text-blue-500 fill-blue-500'} />
            </div>
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-8 space-y-6 max-w-3xl mx-auto w-full scroll-smooth"
      >
        <AnimatePresence mode="popLayout">
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className={`flex group relative ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              id={`msg-${msg.id}`}
            >
              <div className={`flex gap-3 max-w-[85%] ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}>
                <div className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center shrink-0 ${
                  msg.role === "user" ? "bg-[#1A1A1A]" : "bg-[#F5F5F5]"
                }`}>
                  {msg.role === "user" ? (
                    <User size={16} className="text-white" />
                  ) : (
                    <Bot size={16} className="text-[#1A1A1A]" />
                  )}
                </div>
                
                <div className="flex flex-col gap-1 relative">
                  <div className={`px-4 py-3 rounded-2xl text-[15px] leading-relaxed shadow-sm transition-all group-hover:shadow-md ${
                    msg.role === "user" 
                      ? "bg-[#1A1A1A] text-white rounded-tr-none" 
                      : "bg-white border border-[#E5E5E5] text-[#1A1A1A] rounded-tl-none line-break-anywhere"
                  }`}>
                    {editingMessageId === msg.id ? (
                      <div className="flex flex-col gap-2 min-w-[200px] sm:min-w-[400px]">
                        <textarea
                          value={editingContent}
                          onChange={(e) => setEditingContent(e.target.value)}
                          className={`w-full bg-transparent border-none focus:ring-0 p-0 text-[15px] resize-none min-h-[60px] outline-none ${msg.role === 'user' ? 'text-white' : 'text-[#1A1A1A]'}`}
                          autoFocus
                        />
                        <div className="flex justify-end gap-2 pt-2 border-t border-white/10">
                          <button onClick={cancelEdit} className="p-1 px-2 text-[10px] uppercase font-bold hover:opacity-70 transition-opacity">Cancel</button>
                          <button 
                            onClick={() => saveEdit(msg.id)} 
                            className={`p-1 px-3 rounded-md text-[10px] uppercase font-bold flex items-center gap-1 ${msg.role === 'user' ? 'bg-white text-[#1A1A1A]' : 'bg-[#1A1A1A] text-white'}`}
                          >
                            <Check size={10} /> Save
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="markdown-body prose prose-sm max-w-none prose-neutral">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                    )}
                    
                    <div className={`flex items-center justify-between gap-4 mt-1.5 opacity-50`}>
                      <div className={`text-[10px] ${msg.role === "user" ? "text-right w-full" : "text-left"}`}>
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      {msg.role === "assistant" && msg.modelName && (
                        <div className="flex items-center gap-1 bg-[#F5F5F5] px-1.5 py-0.5 rounded-md border border-[#E5E5E5] shrink-0">
                          <Zap size={8} className={msg.modelName.includes('flash') ? "text-amber-500 fill-amber-500" : "text-blue-500 fill-blue-500"} />
                          <span className="text-[8px] font-bold uppercase tracking-tighter text-[#1A1A1A]">
                            {msg.modelName.replace('gemini-', '').replace('-preview', '')}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Message Action Bar */}
                  {editingMessageId !== msg.id && (
                    <div className={`absolute top-0 opacity-0 group-hover:opacity-100 transition-all duration-200 flex items-center gap-1 p-1 bg-white border border-[#E5E5E5] rounded-lg shadow-xl z-20 ${
                      msg.role === "user" ? "right-full mr-2" : "left-full ml-2"
                    }`}>
                      {msg.role === "assistant" && (
                        <>
                          <button 
                            onClick={() => handleFeedback(msg.id, "up")}
                            className={`p-1.5 rounded-md transition-colors ${msg.feedback === 'up' ? 'bg-green-50 text-green-600' : 'hover:bg-[#F5F5F5] text-[#8E8E8E] hover:text-[#1A1A1A]'}`}
                            title="Helpful"
                          >
                            <ThumbsUp size={13} className={msg.feedback === 'up' ? 'fill-green-600' : ''} />
                          </button>
                          <button 
                            onClick={() => handleFeedback(msg.id, "down")}
                            className={`p-1.5 rounded-md transition-colors ${msg.feedback === 'down' ? 'bg-red-50 text-red-600' : 'hover:bg-[#F5F5F5] text-[#8E8E8E] hover:text-[#1A1A1A]'}`}
                            title="Not helpful"
                          >
                            <ThumbsDown size={13} className={msg.feedback === 'down' ? 'fill-red-600' : ''} />
                          </button>
                          <div className="w-[1px] h-3 bg-[#E5E5E5] mx-0.5" />
                        </>
                      )}
                      <button 
                        onClick={() => copyToClipboard(msg.content)}
                        className="p-1.5 hover:bg-[#F5F5F5] rounded-md text-[#8E8E8E] hover:text-[#1A1A1A] transition-colors"
                        title="Copy content"
                      >
                        <Copy size={13} />
                      </button>
                      <button 
                        onClick={() => startEditing(msg.id, msg.content)}
                        className="p-1.5 hover:bg-[#F5F5F5] rounded-md text-[#8E8E8E] hover:text-[#1A1A1A] transition-colors"
                        title="Edit message"
                      >
                        <Pencil size={13} />
                      </button>
                      <button 
                        onClick={() => deleteMessage(msg.id)}
                        className="p-1.5 hover:bg-red-50 rounded-md text-[#8E8E8E] hover:text-red-500 transition-colors"
                        title="Delete message"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}

          {/* Show starter prompts if only the initial greeting exists */}
          {messages.length === 1 && (
            <motion.div 
              key="starter-prompts"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ delay: 0.4 }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4"
            >
              {STARTER_PROMPTS.map((item, pIdx) => (
                <button
                  key={pIdx}
                  onClick={() => handleSend(undefined, item.prompt)}
                  className="flex flex-col text-left p-4 bg-white border border-[#E5E5E5] rounded-2xl hover:border-[#1A1A1A] hover:shadow-md transition-all group"
                >
                  <div className="flex items-center gap-2 mb-2">
                    {item.icon}
                    <span className="text-[12px] font-bold uppercase tracking-wider text-[#8E8E8E] group-hover:text-[#1A1A1A] transition-colors">{item.title}</span>
                  </div>
                  <p className="text-[13px] text-[#4A4A4A] group-hover:text-[#1A1A1A] line-clamp-2">
                    "{item.prompt}"
                  </p>
                </button>
              ))}
            </motion.div>
          )}

          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 5, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex justify-start items-start gap-3"
            >
              <div className="w-8 h-8 rounded-lg bg-[#F5F5F5] flex-shrink-0 flex items-center justify-center border border-[#E5E5E5] shadow-sm">
                <Bot size={16} className="text-[#1A1A1A]" />
              </div>
              <div className="flex flex-col gap-2">
                <div className="px-5 py-3.5 bg-white border border-[#E5E5E5] rounded-2xl rounded-tl-none shadow-sm flex items-center justify-center">
                  <div className="flex gap-1.5 px-0.5">
                    {[0, 0.15, 0.3].map((delay) => (
                      <motion.div 
                        key={delay}
                        animate={{ 
                          y: [0, -6, 0],
                          opacity: [0.3, 1, 0.3]
                        }} 
                        transition={{ 
                          repeat: Infinity, 
                          duration: 0.8, 
                          ease: "easeInOut",
                          delay 
                        }}
                        className="w-1.5 h-1.5 bg-[#1A1A1A] rounded-full" 
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-1">
                  <div className="w-1 h-1 bg-amber-500 rounded-full animate-pulse" />
                  <span className="text-[10px] text-[#8E8E8E] uppercase tracking-widest font-bold">Bot is reasoning</span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Input Area */}
      <div className="p-4 bg-white border-t border-[#E5E5E5] sticky bottom-0">
        {/* Suggestions chips */}
        <AnimatePresence>
          {((suggestions.length > 0) || (isInputFocused && input === "" && messages.length > 1)) && !isLoading && (
            <motion.div 
              initial={{ opacity: 0, y: 10, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: 10, height: 0 }}
              className="max-w-3xl mx-auto mb-4 overflow-hidden"
            >
              <div className="flex items-center gap-2 mb-2 ml-1">
                <Sparkles size={12} className="text-amber-500 fill-amber-500" />
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#8E8E8E]">
                  {suggestions.length > 0 ? "Recommended for you" : "Recently searched"}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {(suggestions.length > 0 ? suggestions : Array.from(new Set(messages.filter(m => m.role === "user").map(m => m.content).reverse())).slice(0, 3)).map((suggestion, index) => (
                  <motion.button
                    key={suggestion + index}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => handleSend(undefined, suggestion)}
                    className="text-[12px] font-medium px-4 py-2 bg-[#F5F5F5] text-[#1A1A1A] rounded-full hover:bg-[#1A1A1A] hover:text-white transition-all border border-transparent hover:border-[#E5E5E5] shadow-sm flex items-center gap-2 group whitespace-nowrap active:scale-95"
                  >
                    <span className="w-1 h-1 bg-[#8E8E8E] group-hover:bg-white rounded-full transition-colors" />
                    {suggestion}
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <form 
          onSubmit={handleSend}
          className={`max-w-3xl mx-auto relative flex items-center transition-all duration-300 ${isInputFocused ? "scale-[1.01]" : "scale-100"}`}
        >
          <input
            id="chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onFocus={() => setIsInputFocused(true)}
            onBlur={() => setTimeout(() => setIsInputFocused(false), 200)} // Small delay to allow button clicks
            placeholder={isListening ? "Listening..." : "Type your question..."}
            disabled={isLoading}
            autoComplete="off"
            spellCheck={false}
            className={`w-full bg-[#F5F5F5] border-none rounded-2xl px-5 py-4 pr-24 focus:ring-2 focus:ring-[#1A1A1A] outline-none transition-all placeholder:text-[#8E8E8E] text-[15px] shadow-inner ${isListening ? "ring-2 ring-red-400" : ""} ${isInputFocused ? "bg-white ring-2 ring-[#1A1A1A]/10" : ""}`}
          />
          <div className="absolute right-2 flex items-center gap-1">
            <button
              type="button"
              onClick={toggleListening}
              disabled={isLoading}
              className={`p-2.5 rounded-xl transition-all active:scale-95 ${
                isListening ? "bg-red-500 text-white animate-pulse" : "bg-[#F5F5F5] text-[#8E8E8E] hover:text-[#1A1A1A]"
              }`}
              title={isListening ? "Stop Listening" : "Start Voice Input"}
            >
              {isListening ? <MicOff size={20} /> : <Mic size={20} />}
            </button>
            <button
              id="send-button"
              type="submit"
              disabled={!input.trim() || isLoading}
              className="p-2.5 bg-[#1A1A1A] text-white rounded-xl disabled:opacity-30 disabled:grayscale transition-all active:scale-95"
            >
              {isLoading ? <Loader2 size={20} className="animate-spin" /> : <Send size={20} />}
            </button>
          </div>
        </form>
        <p className="text-[10px] text-center text-[#8E8E8E] mt-3 uppercase tracking-wider font-medium">
          Built for the Internship Project Portfolio
        </p>
      </div>
    </div>
  );
}

