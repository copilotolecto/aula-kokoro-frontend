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
      const data = await res.json();
      setEscenas(data.escenas || []);
      setTodosLosVerbos(data.verbos_disponibles || []);
      setEscenaActual(0);
      setPaso("narracion");
    } catch { alert("El servidor gratuito esta despertando; espera 30 segundos y vuelve a
intentarlo."); }
  setCargando(false);
            };
