import { useState, useRef } from "react"
import axios from "axios"
import Editor from "@monaco-editor/react"
import { motion, AnimatePresence } from "framer-motion"
import { Play, Search, AlertCircle, CheckCircle, Code, AlignLeft, RefreshCw, XCircle, ChevronRight, Layers, Eye } from "lucide-react"
import toast, { Toaster } from "react-hot-toast"

const LANGUAGES = [
  { id: "cpp", name: "C++" },
  { id: "python", name: "Python" },
  { id: "java", name: "Java" }
]

function App() {
  const [codeA, setCodeA] = useState("")
  const [codeB, setCodeB] = useState("")
  const [language, setLanguage] = useState("cpp")
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [commonTokens, setCommonTokens] = useState([])
  const [errors, setErrors] = useState("")
  const [activeTab, setActiveTab] = useState("breakdown") // breakdown | matches | tokens | errors

  // Monaco editor and decorations state
  const editorRefA = useRef(null)
  const editorRefB = useRef(null)
  const monacoRef = useRef(null)
  const [decorationsA, setDecorationsA] = useState([])
  const [decorationsB, setDecorationsB] = useState([])

  const handleEditorAMount = (editor, monaco) => {
    editorRefA.current = editor
    monacoRef.current = monaco
  }

  const handleEditorBMount = (editor, monaco) => {
    editorRefB.current = editor
    monacoRef.current = monaco
  }

  const clearDecorations = () => {
    if (editorRefA.current && decorationsA.length > 0) {
      editorRefA.current.deltaDecorations(decorationsA, [])
      setDecorationsA([])
    }
    if (editorRefB.current && decorationsB.length > 0) {
      editorRefB.current.deltaDecorations(decorationsB, [])
      setDecorationsB([])
    }
  }

  const handleCodeAChange = (value) => {
    setCodeA(value || "")
    clearDecorations()
  }

  const handleCodeBChange = (value) => {
    setCodeB(value || "")
    clearDecorations()
  }

  const applyHighlights = (matches) => {
    if (!editorRefA.current || !editorRefB.current || !monacoRef.current) return

    clearDecorations()

    const monaco = monacoRef.current
    const newDecsA = []
    const newDecsB = []

    matches.forEach((match) => {
      newDecsA.push({
        range: new monaco.Range(match.lineStartA, 1, match.lineEndA, 1),
        options: {
          isWholeLine: true,
          className: "monaco-match-highlight-a",
        }
      })

      newDecsB.push({
        range: new monaco.Range(match.lineStartB, 1, match.lineEndB, 1),
        options: {
          isWholeLine: true,
          className: "monaco-match-highlight-b",
        }
      })
    })

    const appliedA = editorRefA.current.deltaDecorations([], newDecsA)
    const appliedB = editorRefB.current.deltaDecorations([], newDecsB)

    setDecorationsA(appliedA)
    setDecorationsB(appliedB)
  }

  const revealMatch = (match) => {
    if (editorRefA.current && editorRefB.current) {
      editorRefA.current.revealLineInCenter(match.lineStartA)
      editorRefB.current.revealLineInCenter(match.lineStartB)
      
      // Flash editor focus
      editorRefA.current.focus()
      
      toast.success(`Jumped to lines ${match.lineStartA} (A) and ${match.lineStartB} (B)`, {
        duration: 1500,
        position: "bottom-center"
      })
    }
  }

  const compareCode = async () => {
    if (!codeA.trim() || !codeB.trim()) {
      toast.error("Please enter code in both editors first.")
      return
    }

    setLoading(true)
    setErrors("")
    setCommonTokens([])
    setActiveTab("breakdown")
    clearDecorations()

    try {
      const res = await axios.post("http://localhost:5000/compare", { 
        codeA, 
        codeB, 
        language 
      })
      
      const { overallSimilarity, tokenSimilarity, astSimilarity, matches } = res.data
      
      setResult({
        overall: overallSimilarity,
        token: tokenSimilarity,
        ast: astSimilarity,
        matches: matches || []
      })

      if (matches && matches.length > 0) {
        applyHighlights(matches)
        toast.success(`Comparison complete! Found ${matches.length} matching code segments.`)
      } else {
        toast.success("Comparison complete! No matching blocks found.")
      }
    } catch (err) {
      console.error(err)
      toast.error("Server error. Make sure backend is running.")
    }

    setLoading(false)
  }

  const highlightCode = () => {
    if (!codeA.trim() || !codeB.trim()) {
      toast.error("Please enter code in both editors to find common tokens.")
      return
    }
    
    setErrors("")
    setResult(null)
    setActiveTab("tokens")
    clearDecorations()

    const wordsA = codeA.split(/\s+/)
    const wordsB = codeB.split(/\s+/)

    const common = wordsA.filter(word => wordsB.includes(word) && word.length > 1)
    setCommonTokens(common.slice(0, 30))
    toast.success("Tokens analyzed")
  }

  const checkErrors = async (code, label) => {
    if (!code.trim()) {
      toast.error(`Please enter some code in ${label} to check.`)
      return
    }

    setCommonTokens([])
    setResult(null)
    setActiveTab("errors")
    clearDecorations()
    
    const toastId = toast.loading(`Checking code semantics for ${label}...`)

    try {
      const res = await axios.post("http://localhost:5000/check-error", { 
        code, 
        language 
      })
      setErrors(`${label} (${language.toUpperCase()}): \n\n${res.data.errors}`)
      
      if (res.data.errors.includes("No syntax errors")) {
        toast.success(`${label} looks good!`, { id: toastId })
      } else {
        toast.error(`Diagnostics returned messages for ${label}`, { id: toastId })
      }
    } catch (err) {
      toast.error("Error checking code. Backend might be down.", { id: toastId })
    }
  }

  return (
    <div className="min-h-screen bg-[#0E1117] text-gray-200 font-sans selection:bg-indigo-500/30">
      <Toaster position="top-right" toastOptions={{
        style: { background: '#1f2937', color: '#f9fafb', border: '1px solid #374151' }
      }}/>
      
      {/* HEADER */}
      <header className="sticky top-0 z-50 bg-[#161B22]/85 backdrop-blur-md border-b border-gray-800 p-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-indigo-500 to-purple-500 p-2 rounded-xl shadow-lg shadow-indigo-500/20">
              <Code className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400 tracking-tight">
                ASTra
              </h1>
              <p className="text-[10px] text-gray-500 font-mono tracking-widest uppercase">Multi-Language Similarity</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-400 font-medium">Parser Language:</span>
            <select 
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value)
                setResult(null)
                clearDecorations()
              }}
              className="bg-[#21262d] border border-gray-700 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all font-medium appearance-none min-w-[140px] text-gray-100 cursor-pointer"
            >
              {LANGUAGES.map(lang => (
                <option key={lang.id} value={lang.id}>{lang.name}</option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6 space-y-6">

        {/* TOOLBAR */}
        <div className="flex flex-wrap items-center justify-center gap-4 p-4 bg-[#161B22] rounded-2xl border border-gray-800/60 shadow-xl">
          <button
            onClick={compareCode}
            disabled={loading}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed px-6 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-lg shadow-indigo-500/20"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {loading ? "Analyzing AST & Tokens..." : "Run Plagiarism Scan"}
          </button>

          <button
            onClick={highlightCode}
            className="flex items-center gap-2 bg-[#21262d] hover:bg-[#30363d] border border-gray-700 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
          >
            <Search className="w-4 h-4 text-purple-400" />
            Common Tokens
          </button>

          <div className="h-8 w-px bg-gray-700 mx-2 hidden sm:block"></div>

          <button
            onClick={() => checkErrors(codeA, "Code A")}
            className="flex items-center gap-2 bg-[#21262d] hover:bg-[#30363d] border border-gray-700 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
          >
            <AlertCircle className="w-4 h-4 text-orange-400" />
            Check Editor A
          </button>

          <button
            onClick={() => checkErrors(codeB, "Code B")}
            className="flex items-center gap-2 bg-[#21262d] hover:bg-[#30363d] border border-gray-700 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all"
          >
            <AlertCircle className="w-4 h-4 text-orange-400" />
            Check Editor B
          </button>
        </div>

        {/* EDITORS */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <motion.div 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
            className="bg-[#161B22] rounded-2xl overflow-hidden border border-gray-800 flex flex-col shadow-2xl"
          >
            <div className="p-4 bg-[#0d1117] border-b border-gray-800 flex justify-between items-center">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.6)]"></div>
                Source Code A
              </h2>
              {decorationsA.length > 0 && (
                <span className="text-[11px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded">
                  Highlighted matches active
                </span>
              )}
            </div>
            <div className="p-2 grow">
              <Editor
                height="450px"
                language={language}
                theme="vs-dark"
                value={codeA}
                onChange={handleCodeAChange}
                onMount={handleEditorAMount}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
                  fontLigatures: true,
                  padding: { top: 16 },
                  scrollBeyondLastLine: false,
                  smoothScrolling: true,
                  cursorBlinking: "smooth"
                }}
              />
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}
            className="bg-[#161B22] rounded-2xl overflow-hidden border border-gray-800 flex flex-col shadow-2xl"
          >
            <div className="p-4 bg-[#0d1117] border-b border-gray-800 flex justify-between items-center">
              <h2 className="text-sm font-semibold flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.6)]"></div>
                Target Code B
              </h2>
              {decorationsB.length > 0 && (
                <span className="text-[11px] font-mono bg-purple-500/10 text-purple-400 border border-purple-500/20 px-2 py-0.5 rounded">
                  Highlighted matches active
                </span>
              )}
            </div>
            <div className="p-2 grow">
              <Editor
                height="450px"
                language={language}
                theme="vs-dark"
                value={codeB}
                onChange={handleCodeBChange}
                onMount={handleEditorBMount}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  fontFamily: "'Fira Code', 'JetBrains Mono', monospace",
                  fontLigatures: true,
                  padding: { top: 16 },
                  scrollBeyondLastLine: false,
                  smoothScrolling: true,
                  cursorBlinking: "smooth"
                }}
              />
            </div>
          </motion.div>
        </div>

        {/* RESULTS DASHBOARD */}
        <AnimatePresence mode="wait">
          {(result !== null || commonTokens.length > 0 || errors) && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="bg-[#161B22] rounded-2xl border border-gray-800 overflow-hidden shadow-2xl"
            >
              <div className="flex border-b border-gray-800 bg-[#0d1117]">
                <button
                  onClick={() => setActiveTab("breakdown")}
                  className={`px-6 py-4 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 ${activeTab === 'breakdown' && result !== null ? 'text-indigo-400 border-indigo-400 bg-indigo-500/5' : 'text-gray-400 border-transparent hover:bg-[#161B22]'}`}
                >
                  <Layers className="w-4 h-4" />
                  Score Breakdown
                </button>
                {result && result.matches.length > 0 && (
                  <button
                    onClick={() => setActiveTab("matches")}
                    className={`px-6 py-4 text-sm font-medium transition-colors border-b-2 flex items-center gap-2 ${activeTab === 'matches' ? 'text-emerald-400 border-emerald-400 bg-emerald-500/5' : 'text-gray-400 border-transparent hover:bg-[#161B22]'}`}
                  >
                    <Eye className="w-4 h-4" />
                    Matching Segments ({result.matches.length})
                  </button>
                )}
                <button
                  onClick={() => setActiveTab("tokens")}
                  className={`px-6 py-4 text-sm font-medium transition-colors border-b-2 ${activeTab === 'tokens' && commonTokens.length > 0 ? 'text-purple-400 border-purple-400 bg-purple-500/5' : 'text-gray-400 border-transparent hover:bg-[#161B22]'}`}
                >
                  Common Signatures
                </button>
                <button
                  onClick={() => setActiveTab("errors")}
                  className={`px-6 py-4 text-sm font-medium transition-colors border-b-2 ${activeTab === 'errors' && errors ? 'text-orange-400 border-orange-400 bg-orange-500/5' : 'text-gray-400 border-transparent hover:bg-[#161B22]'}`}
                >
                  Compiler Diagnostics
                </button>
              </div>

              <div className="p-8">
                {/* Score Breakdown Tab */}
                {activeTab === "breakdown" && result !== null && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
                      
                      {/* Overall Similarity circular gauge */}
                      <div className="flex flex-col items-center p-6 bg-[#0d1117] rounded-xl border border-gray-800">
                        <span className="text-xs font-mono text-gray-500 uppercase tracking-widest mb-4">Overall Score (Weighted)</span>
                        <div className="relative w-40 h-40 flex items-center justify-center">
                          <svg className="w-full h-full transform -rotate-90">
                            <circle cx="80" cy="80" r="70" strokeWidth="10" stroke="#1f2937" fill="none" />
                            <motion.circle
                              cx="80" cy="80" r="70" strokeWidth="10" 
                              stroke={result.overall > 70 ? "#ef4444" : result.overall > 40 ? "#f59e0b" : "#10b981"} 
                              fill="none" strokeLinecap="round"
                              initial={{ strokeDasharray: "0 1000" }} 
                              animate={{ strokeDasharray: `${(result.overall / 100) * 440} 1000` }}
                              transition={{ duration: 1.2, ease: "easeOut" }}
                            />
                          </svg>
                          <div className="absolute flex flex-col items-center">
                            <span className="text-4xl font-extrabold tracking-tighter text-white">
                              {result.overall}<span className="text-xl text-gray-400">%</span>
                            </span>
                            <span className="text-[10px] text-gray-500 uppercase tracking-wide mt-1">Match</span>
                          </div>
                        </div>
                        <p className={`mt-6 text-sm font-semibold ${result.overall > 70 ? "text-red-400" : result.overall > 40 ? "text-yellow-400" : "text-emerald-400"}`}>
                          {result.overall > 70 ? "Critical Similarity Alarm" : result.overall > 40 ? "Moderate Similarity Warning" : "Independent Code Structure"}
                        </p>
                      </div>

                      {/* Token-Level & AST-Level Breakdown Bars */}
                      <div className="md:col-span-2 space-y-6 bg-[#0d1117] p-6 rounded-xl border border-gray-800">
                        <h4 className="text-sm font-mono text-gray-400 uppercase tracking-wide border-b border-gray-800 pb-3">Similarity Metrics</h4>
                        
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-gray-300">Lexical similarity (Token-Level Winnowing)</span>
                            <span className="font-mono text-indigo-400">{result.token}%</span>
                          </div>
                          <div className="w-full bg-gray-800 rounded-full h-3">
                            <motion.div 
                              initial={{ width: 0 }} 
                              animate={{ width: `${result.token}%` }} 
                              transition={{ duration: 1 }}
                              className="bg-indigo-500 h-3 rounded-full"
                            />
                          </div>
                          <p className="text-[11px] text-gray-500 leading-relaxed">
                            Measures exact/near-exact keywords, identifiers, and token sequences. Sensitive to renaming variables but good for literal copy-pastes.
                          </p>
                        </div>

                        <div className="space-y-2 pt-2">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-gray-300">Structural similarity (AST Node winnowing)</span>
                            <span className="font-mono text-purple-400">{result.ast}%</span>
                          </div>
                          <div className="w-full bg-gray-800 rounded-full h-3">
                            <motion.div 
                              initial={{ width: 0 }} 
                              animate={{ width: `${result.ast}%` }} 
                              transition={{ duration: 1 }}
                              className="bg-purple-500 h-3 rounded-full"
                            />
                          </div>
                          <p className="text-[11px] text-gray-500 leading-relaxed">
                            Compares compiler syntax tree shapes. Highly resilient to structural obfuscation, local statement reordering, dead-code inserts, and renaming.
                          </p>
                        </div>
                      </div>

                    </div>
                  </motion.div>
                )}

                {/* Matching Segments Tab */}
                {activeTab === "matches" && result && result.matches.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                    <h3 className="text-base font-semibold text-gray-200">Matched Structural Segments</h3>
                    <p className="text-xs text-gray-400">Click a match card to auto-scroll both editors to matching code lines.</p>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[350px] overflow-y-auto pr-2">
                      {result.matches.map((match, idx) => (
                        <div 
                          key={idx}
                          onClick={() => revealMatch(match)}
                          className="bg-[#0d1117] border border-gray-800 hover:border-indigo-500/50 p-4 rounded-xl cursor-pointer hover:bg-indigo-950/10 transition-all flex items-center justify-between group"
                        >
                          <div className="space-y-1">
                            <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded">
                              Match #{idx + 1}
                            </span>
                            <div className="text-xs font-mono text-gray-300 mt-2">
                              <div>Editor A: <span className="text-indigo-400">Lines {match.lineStartA}–{match.lineEndA}</span></div>
                              <div>Editor B: <span className="text-purple-400">Lines {match.lineStartB}–{match.lineEndB}</span></div>
                            </div>
                          </div>
                          <ChevronRight className="w-5 h-5 text-gray-600 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all" />
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Common Signatures Tab */}
                {activeTab === "tokens" && commonTokens.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                    <h3 className="text-lg font-medium mb-6 flex items-center gap-2">
                      <AlignLeft className="w-5 h-5 text-purple-400" />
                      Extracted Common Signatures ({commonTokens.length})
                    </h3>
                    <div className="flex flex-wrap gap-2.5">
                      {commonTokens.map((token, index) => (
                        <motion.span
                          initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: index * 0.02 }}
                          key={index} className="bg-[#21262d] border border-purple-500/20 text-purple-300 font-mono px-3 py-1.5 rounded-lg text-sm shadow-sm"
                        >
                          {token}
                        </motion.span>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Diagnostics Tab */}
                {activeTab === "errors" && errors && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                    <div className={`p-6 rounded-xl border ${errors.includes("No syntax errors") ? 'bg-emerald-900/10 border-emerald-500/20' : 'bg-red-900/10 border-red-500/20'}`}>
                      <h3 className={`text-lg font-medium mb-4 flex items-center gap-2 ${errors.includes("No syntax errors") ? 'text-emerald-400' : 'text-red-400'}`}>
                        {errors.includes("No syntax errors") ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                        Diagnostic Report
                      </h3>
                      <pre className="font-mono text-sm break-words whitespace-pre-wrap text-gray-300 leading-relaxed">
                        {errors}
                      </pre>
                    </div>
                  </motion.div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}

export default App