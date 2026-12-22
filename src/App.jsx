import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { motion, AnimatePresence } from "framer-motion";
import { KokoroTTS } from "kokoro-js";
// PEGA AQUI LA URL DE TU BACKEND EN RENDER (sin barra al final):
const URL_BACKEND = "https://aula-kokoro-backend-5.onrender.com";
function App() {
  const [paso, setPaso] = useState("subir");
  const [cargando, setCargando] = useState(false);
  const [estadoVoz, setEstadoVoz] = useState("Cargando voz neuronal Kokoro...");
  const kokoroRef = useRef(null);  const [escenas, setEscenas] = useState([]);
  const [escenaActual, setEscenaActual] = useState(0);
  const [todosLosVerbos, setTodosLosVerbos] = useState([]);
  const [modoVoz, setModoVoz] = useState("silabeado");
  const [listaEntrenamiento, setListaEntrenamiento] = useState([]);
  const [indiceVerbo, setIndiceVerbo] = useState(0);
  const [silabaActiva, setSilabaActiva] = useState(0);
  const [segundos, setSegundos] = useState(10);
  
  // Cargar modelo abierto Kokoro-82M en el navegador (Chrome / Edge / Brave)
  useEffect(() => {
     KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8" })
       .then((tts) => { kokoroRef.current = tts; setEstadoVoz("Voz Kokoro Open Source lista"); })
       .catch(() => setEstadoVoz("Modo voz nativa del navegador activo"));
  }, []);
  
  // Funcion unificada de lectura (Kokoro neuronal con respaldo automatico)
  const hablarTexto = async (texto, velocidad = 1.0, alTerminar = null) => {
    if (kokoroRef.current) {
      try {
        const audio = await kokoroRef.current.generate(texto, { voice: "ef_dora", speed: velocidad });
        const blob = new Blob([audio.toWav()], { type: "audio/wav" });
        const url = URL.createObjectURL(blob);
        const player = new Audio(url);
        player.onended = () => { if (alTerminar) alTerminar(); };
        player.play();
        return;
      } catch {}
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(texto);
    u.lang = "es-ES";
    u.rate = velocidad;
    if (alTerminar) u.onend = alTerminar;
    window.speechSynthesis.speak(u);
  };
  const manejarSubida = async (e) => {
    const archivo = e.target.files[0];
    if (!archivo) return;
    setCargando(true);
    const formData = new FormData();
    formData.append("file", archivo);
    try {
      const res = await fetch(`${URL_BACKEND}/procesar-pdf/`, { method: "POST", body: formData });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setEscenas(data.escenas || []);
      setTodosLosVerbos(data.verbos_disponibles || []);
      setEscenaActual(0);
      setPaso("narracion");
    } catch { alert("El servidor gratuito esta despertando; espera 30 segundos y vuelve a intentarlo."); }
  setCargando(false);
            };

  const entrenar = async () => {
    setCargando(true);
    try {
      const res = await fetch(`${URL_BACKEND}/generar-entrenamiento/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verbos: todosLosVerbos, cantidad: 5 }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setListaEntrenamiento(data.entrenamiento || []);
      setIndiceVerbo(0);
      setSilabaActiva(0);
      setSegundos(10);
      setPaso("entrenamiento");
    } catch { alert("No se pudo crear el entrenamiento. Vuelve a intentarlo."); }
    setCargando(false);
  };

  const verbo = listaEntrenamiento[indiceVerbo];
  const escena = escenas[escenaActual];

  useEffect(() => {
    if (paso !== "entrenamiento" || !verbo) return;
    setSegundos(10);
    setSilabaActiva(0);
    const reloj = setInterval(() => setSegundos((s) => Math.max(s - 1, 0)), 1000);
    const marca = setInterval(() => setSilabaActiva((i) => (i + 1) % verbo.silabas.length), 800);
    return () => { clearInterval(reloj); clearInterval(marca); };
  }, [paso, verbo]);

  const leerVerbo = () => {
    if (modoVoz === "silabeado") hablarTexto(verbo.silabas.join(", "), 0.7, () => hablarTexto(verbo.palabra, 0.9));
    else hablarTexto(verbo.palabra, 0.9);
  };

  const boton = { padding: "12px 20px", margin: 6, fontSize: 16, borderRadius: 10, border: "none", background: "#4f46e5", color: "white", cursor: "pointer" };
  const imagen = { maxWidth: "100%", borderRadius: 16 };

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: 20, textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
      <h1>Aula IA Kokoro</h1>
      <p>{estadoVoz}</p>
      {cargando && <p>Trabajando... puede tardar un par de minutos.</p>}

      {paso === "subir" && (
        <label style={{ ...boton, display: "inline-block" }}>
          Subir un PDF
          <input type="file" accept="application/pdf" onChange={manejarSubida} disabled={cargando} hidden />
        </label>
      )}

      {paso === "narracion" && escena && (
        <motion.div key={escenaActual} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          {escena.imagen_ia && <img src={escena.imagen_ia} alt="" style={imagen} />}
          {escena.svg_animado && <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(escena.svg_animado)}`} alt="" style={imagen} />}
          <h2>{escena.frase}</h2>
          <button style={boton} onClick={() => hablarTexto(escena.frase)}>Escuchar</button>
          {escenaActual < escenas.length - 1 ? (
            <button style={boton} onClick={() => setEscenaActual(escenaActual + 1)}>Siguiente</button>
          ) : (
            <button style={boton} onClick={entrenar} disabled={cargando || !todosLosVerbos.length}>Entrenar verbos</button>
          )}
        </motion.div>
      )}

      {paso === "entrenamiento" && verbo && (
        <div>
          {verbo.pictograma_ia && <img src={verbo.pictograma_ia} alt="" style={{ ...imagen, width: 280 }} />}
          <h2 style={{ fontSize: 48 }}>
            {verbo.silabas.map((s, i) => (
              <span key={i} style={{ color: modoVoz === "silabeado" && i === silabaActiva ? "#e11d48" : "inherit" }}>{s}</span>
            ))}
          </h2>
          <p>Tiempo: {segundos} s</p>
          <button style={boton} onClick={leerVerbo}>Escuchar</button>
          <button style={boton} onClick={() => setModoVoz(modoVoz === "silabeado" ? "normal" : "silabeado")}>
            Modo: {modoVoz}
          </button>
          {indiceVerbo < listaEntrenamiento.length - 1 ? (
            <button style={boton} onClick={() => setIndiceVerbo(indiceVerbo + 1)}>Siguiente</button>
          ) : (
            <button style={boton} onClick={() => setPaso("subir")}>Terminar</button>
          )}
        </div>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
