import React, { useState, useEffect, useRef } from 'react';
import { Clipboard, Activity, AlertCircle, Stethoscope, Eraser, ChevronRight, FileText, Send, Loader2, Key, ShieldCheck, Lock, Brain, ListPlus, Plus, FlaskConical, Thermometer } from 'lucide-react';

const AdmissionNoteApp = () => {
  // --- State Management ---
  const [inputText, setInputText] = useState('');
  
  // Output States
  const [generatedNote, setGeneratedNote] = useState('');
  const [missingInfo, setMissingInfo] = useState([]);
  const [ddx, setDdx] = useState([]); // New: Differential Diagnosis
  
  // UI States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('note'); // 'note' or 'analysis'
  
  // API Key Management
  const [userApiKey, setUserApiKey] = useState('');
  const [isKeySaved, setIsKeySaved] = useState(false);

  // --- Effects & Helpers ---

  // Load key on mount
  useEffect(() => {
    const savedKey = localStorage.getItem('my_gemini_api_key');
    if (savedKey) {
      setUserApiKey(savedKey);
      setIsKeySaved(true);
    }
  }, []);

  // Auto-resize textarea
  const textareaRef = useRef(null);
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = textareaRef.current.scrollHeight + 'px';
    }
  }, [inputText]);

  // Switch to analysis tab automatically if note is generated and user is updating
  useEffect(() => {
    if (generatedNote && ddx.length > 0 && activeTab === 'note' && loading) {
       // Optional: Auto-switch logic
    }
  }, [generatedNote, ddx, loading]);

  const handleSaveKey = () => {
    if (userApiKey.trim()) {
      localStorage.setItem('my_gemini_api_key', userApiKey);
      setIsKeySaved(true);
    }
  };

  const handleClearKey = () => {
    localStorage.removeItem('my_gemini_api_key');
    setUserApiKey('');
    setIsKeySaved(false);
  };

  const appendText = (textToAppend) => {
    const newValue = inputText + (inputText.trim() ? '\n\n' : '') + textToAppend;
    setInputText(newValue);
    // Focus textarea
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
      }
    }, 100);
  };

  // --- Core Logic ---

  const handleGenerate = async () => {
    if (!inputText.trim()) return;
    if (!userApiKey) {
      setError("請先設定 API Key");
      return;
    }

    setLoading(true);
    setError(null);
    
    try {
      const systemPrompt = `
        You are an expert medical scribe and clinical assistant. 
        Your task is to take unstructured, fragmented, and potentially mixed Chinese/English patient notes and convert them into a formal, professional Medical Admission Note in standard English.
        
        The standard Admission Note format should include:
        1. Identification (ID)
        2. Chief Complaint (CC)
        3. History of Present Illness (HPI)
        4. Past Medical History (PMH)
        5. Personal/Social History (PH/SH)
        6. Family History (FH)
        7. Medications (Meds)
        8. Allergies (Allergies)
        9. Review of Systems (ROS)
        10. Physical Examination (PE)
        11. Labs & Imaging (if provided)
        12. Assessment & Plan (A/P)

        NEW REQUIREMENTS:
        1. **Integration**: If the input contains updates (e.g., "Lab results added", "New vitals"), merge them intelligently into the appropriate sections of the note.
        2. **Differential Diagnosis**: Based on the provided information, provide a list of 3-5 potential differential diagnoses.
        3. **Missing Info**: Identify missing critical information.

        RESPONSE FORMAT (JSON Only):
        {
          "admission_note": "The full formatted note string...",
          "missing_information": ["Question 1 (Traditional Chinese)", ...],
          "differential_diagnosis": [
            { "name": "Diagnosis Name", "reasoning": "Brief justification in Traditional Chinese/English mixed" },
            ...
          ]
        }
      `;

      const userQuery = `Input Data: ${inputText}`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${userApiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: userQuery }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
          generationConfig: { responseMimeType: "application/json" }
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error?.message || `API Error: ${response.status}`);
      }

      const result = await response.json();
      const contentText = result.candidates?.[0]?.content?.parts?.[0]?.text;

      if (contentText) {
        const parsedContent = JSON.parse(contentText);
        setGeneratedNote(parsedContent.admission_note);
        setMissingInfo(parsedContent.missing_information || []);
        setDdx(parsedContent.differential_diagnosis || []);
      } else {
        throw new Error("No content generated");
      }

    } catch (err) {
      console.error(err);
      setError("生成失敗：請檢查 API Key 或網路連線。");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    const textArea = document.createElement("textarea");
    textArea.value = generatedNote;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
    const btn = document.getElementById('copy-btn');
    if(btn) {
        const originalText = btn.innerHTML;
        btn.innerText = 'Copied!';
        setTimeout(() => btn.innerHTML = originalText, 2000);
    }
  };

  // --- API Key Screen ---
  if (!isKeySaved) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-xl shadow-lg border border-slate-200 p-8">
          <div className="flex justify-center mb-6">
            <div className="bg-blue-100 p-3 rounded-full">
              <Lock className="w-8 h-8 text-blue-600" />
            </div>
          </div>
          <h2 className="text-2xl font-bold text-center text-slate-800 mb-2">歡迎使用 AI 病歷助手</h2>
          <p className="text-slate-500 text-center mb-8 text-sm">
            請輸入您的 Google Gemini API Key 以啟用進階功能。<br/>
            <span className="text-xs text-slate-400">(Key 僅儲存於您的瀏覽器)</span>
          </p>
          <div className="space-y-4">
            <input 
              type="password" 
              value={userApiKey}
              onChange={(e) => setUserApiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full p-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
            <button 
              onClick={handleSaveKey}
              disabled={!userApiKey}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              安全儲存並開始使用
            </button>
            <div className="text-center mt-4">
              <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-xs text-blue-500 hover:underline">
                取得免費 API Key
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- Main App Screen ---
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans pb-10">
      
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Stethoscope className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 hidden sm:block">AI Admission Note</h1>
              <h1 className="text-xl font-bold text-slate-900 sm:hidden">AI Note</h1>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button onClick={handleClearKey} className="text-xs text-slate-400 hover:text-red-500 flex items-center px-2 py-1">
              <Key className="w-3 h-3 mr-1" /> 重設 Key
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* LEFT COLUMN: Input & Tools */}
        <div className="flex flex-col gap-4 h-[calc(100vh-6rem)] lg:sticky lg:top-24">
          <div className="flex flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1">
            
            {/* Input Toolbar */}
            <div className="p-3 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="font-semibold flex items-center text-slate-700 text-sm">
                <FileText className="w-4 h-4 mr-2 text-blue-600" />
                病人資訊輸入 (Input)
              </h2>
              <button 
                onClick={() => setInputText('')}
                className="text-xs flex items-center text-slate-400 hover:text-red-500 transition-colors"
              >
                <Eraser className="w-3 h-3 mr-1" /> 清空
              </button>
            </div>
            
            {/* Main Textarea */}
            <div className="flex-1 p-4 relative overflow-y-auto">
              <textarea
                ref={textareaRef}
                className="w-full h-full resize-none outline-none text-base leading-relaxed placeholder:text-slate-300 min-h-[200px]"
                placeholder="請輸入病人資訊... (e.g., 65M, chest pain, history of HTN...)&#10;&#10;提示：輸入後隨時可補充 Lab data 或新發現，再次點擊生成即可彙整。"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
            </div>

            {/* Quick Add Tools */}
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 flex gap-2 overflow-x-auto scrollbar-hide">
              <button onClick={() => appendText("Lab Data:\n- WBC: \n- Hb: \n- Cr: ")} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600 transition-colors whitespace-nowrap shadow-sm">
                <FlaskConical className="w-3 h-3 mr-1.5" /> + Lab Data
              </button>
              <button onClick={() => appendText("Vitals:\n- BP: \n- HR: \n- BT: ")} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600 transition-colors whitespace-nowrap shadow-sm">
                <Thermometer className="w-3 h-3 mr-1.5" /> + Vitals
              </button>
              <button onClick={() => appendText("PE Update:\n- ")} className="flex items-center px-3 py-1.5 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-600 hover:border-blue-400 hover:text-blue-600 transition-colors whitespace-nowrap shadow-sm">
                <Plus className="w-3 h-3 mr-1.5" /> + PE
              </button>
            </div>

            {/* Generate Button */}
            <div className="p-4 border-t border-slate-200 bg-white">
              <button
                onClick={handleGenerate}
                disabled={loading || !inputText.trim()}
                className={`w-full py-3 rounded-lg font-medium flex items-center justify-center transition-all shadow-sm ${
                  loading
                    ? 'bg-slate-100 text-slate-400 cursor-wait'
                    : !inputText.trim() 
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      : generatedNote 
                        ? 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-md' // Different color for update
                        : 'bg-blue-600 text-white hover:bg-blue-700 hover:shadow-md'
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    處理中 (Processing)...
                  </>
                ) : generatedNote ? (
                  <>
                    <Brain className="w-5 h-5 mr-2" />
                    更新並彙整資訊 (Update & Integrate)
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5 mr-2" />
                    生成 Admission Note
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Output & Analysis */}
        <div className="flex flex-col gap-4 h-full min-h-[600px]">
          
          {/* Tabs Header */}
          <div className="flex bg-slate-200 p-1 rounded-lg self-start">
            <button
              onClick={() => setActiveTab('note')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all flex items-center ${
                activeTab === 'note' 
                  ? 'bg-white text-blue-600 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <FileText className="w-4 h-4 mr-2" />
              病歷預覽 (Note)
            </button>
            <button
              onClick={() => setActiveTab('analysis')}
              className={`px-4 py-1.5 rounded-md text-sm font-medium transition-all flex items-center ${
                activeTab === 'analysis' 
                  ? 'bg-white text-indigo-600 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Brain className="w-4 h-4 mr-2" />
              診斷與建議 (Analysis)
              {ddx.length > 0 && <span className="ml-2 flex h-2 w-2 rounded-full bg-indigo-500"></span>}
            </button>
          </div>

          {/* Content Area */}
          <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col relative">
            
            {error && (
               <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/90 text-red-500 p-6 text-center backdrop-blur-sm">
                 <AlertCircle className="w-10 h-10 mb-2" />
                 <p>{error}</p>
                 <button onClick={() => setError(null)} className="mt-4 text-sm text-slate-500 underline">關閉</button>
               </div>
            )}

            {/* TAB 1: NOTE */}
            <div className={`flex flex-col h-full ${activeTab === 'note' ? 'block' : 'hidden'}`}>
              <div className="p-3 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <span className="text-xs text-slate-500 font-medium uppercase tracking-wider">Admission Note</span>
                {generatedNote && (
                  <button
                    id="copy-btn"
                    onClick={copyToClipboard}
                    className="text-xs bg-white border border-slate-200 px-3 py-1 rounded-full font-medium text-slate-600 hover:border-blue-500 hover:text-blue-600 transition-all flex items-center shadow-sm"
                  >
                    <Clipboard className="w-3 h-3 mr-1.5" /> Copy
                  </button>
                )}
              </div>
              <div className="flex-1 relative bg-slate-50/30">
                {generatedNote ? (
                  <textarea
                    className="w-full h-full p-6 resize-none outline-none bg-transparent font-mono text-sm leading-relaxed text-slate-800"
                    value={generatedNote}
                    onChange={(e) => setGeneratedNote(e.target.value)}
                    spellCheck={false}
                  />
                ) : (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 p-6">
                    <FileText className="w-12 h-12 mb-2 opacity-20" />
                    <p className="text-sm">等待生成...</p>
                  </div>
                )}
              </div>
            </div>

            {/* TAB 2: ANALYSIS (DDx & Missing Info) */}
            <div className={`flex flex-col h-full overflow-y-auto p-4 space-y-6 bg-slate-50/30 ${activeTab === 'analysis' ? 'block' : 'hidden'}`}>
              
              {/* Differential Diagnosis Card */}
              <div>
                <h3 className="text-sm font-bold text-indigo-900 flex items-center mb-3">
                  <Brain className="w-4 h-4 mr-2 text-indigo-600" />
                  鑑別診斷 (Differential Diagnosis)
                </h3>
                {ddx.length > 0 ? (
                  <div className="grid gap-3">
                    {ddx.map((item, idx) => (
                      <div key={idx} className="bg-white p-4 rounded-lg border border-indigo-100 shadow-sm hover:shadow-md transition-shadow">
                        <div className="font-bold text-slate-800 text-base mb-1">{item.name}</div>
                        <div className="text-sm text-slate-600 leading-relaxed">{item.reasoning}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-sm text-slate-400 italic text-center py-8 bg-slate-100/50 rounded-lg border border-dashed border-slate-200">
                    生成病歷後，AI 將在此提供鑑別診斷。
                  </div>
                )}
              </div>

              {/* Missing Info Card */}
              <div>
                <h3 className="text-sm font-bold text-amber-900 flex items-center mb-3">
                  <AlertCircle className="w-4 h-4 mr-2 text-amber-600" />
                  建議詢問 / 缺失資訊 (Missing Info)
                </h3>
                {missingInfo.length > 0 ? (
                  <div className="bg-amber-50 rounded-lg border border-amber-100 overflow-hidden">
                    <ul className="divide-y divide-amber-100/50">
                      {missingInfo.map((info, idx) => (
                        <li 
                          key={idx} 
                          className="p-3 hover:bg-amber-100/50 cursor-pointer flex items-start group transition-colors"
                          onClick={() => {
                            appendText(`[補充: ${info}] `);
                            setActiveTab('note'); // Switch back to input context conceptually? Or stay. Let's stay but feedback.
                          }}
                        >
                          <Plus className="w-4 h-4 text-amber-500 mt-0.5 mr-2 flex-shrink-0 group-hover:scale-110 transition-transform" />
                          <span className="text-sm text-amber-800">{info}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : ddx.length > 0 ? (
                  <div className="text-sm text-amber-800/60 italic text-center py-4">
                    資訊相當完整，暫無補充建議。
                  </div>
                ) : (
                   <div className="text-sm text-slate-400 italic text-center py-8 bg-slate-100/50 rounded-lg border border-dashed border-slate-200">
                    等待分析...
                  </div>
                )}
              </div>

            </div>

          </div>
        </div>
      </main>
    </div>
  );
};

export default AdmissionNoteApp;