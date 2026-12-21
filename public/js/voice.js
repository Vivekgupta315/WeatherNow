// Web Speech API lifecycle. No weather fetching or response generation here.
export function setupVoice({ voiceButton, voiceStatus, askAI, userQuestion, onQuestion, isBusy }) {
    const voiceHint = "Tap the microphone or Ask with an empty message to speak.";
    let pendingQuestion = null;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let voiceActive = false;
    let voiceError = false;
    let transcript = "";
    let submitVoice = true;

    function setListening(active) {
        voiceActive = active;
        voiceButton.classList.toggle("listening", active);
        voiceButton.setAttribute("aria-pressed", String(active));
        askAI.classList.toggle("listening", active);
        askAI.textContent = active ? "Stop" : "Ask";
    }

    function startListening() {
        if (isBusy() || voiceActive) return;
        if (!recognition) {
            voiceStatus.textContent = "Voice recognition isn't supported here. Try Chrome with microphone permission, or type your question.";
            return;
        }
        if (!window.isSecureContext) {
            voiceStatus.textContent = "Open the app on HTTPS or localhost to use your microphone.";
            return;
        }
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        transcript = "";
        voiceError = false;
        submitVoice = true;
        pendingQuestion = null;
        setListening(true);
        voiceStatus.textContent = "Starting microphone...";
        try {
            recognition.start(); // Call in the direct click event for microphone permissions.
        } catch (error) {
            setListening(false);
            voiceStatus.textContent = "Couldn't start the microphone. Check permissions and try again.";
        }
    }

    function stopListening() {
        if (!voiceActive) return;
        voiceStatus.textContent = "Processing your voice...";
        try { recognition.stop(); }
        catch (error) { setListening(false); }
    }

    if (SpeechRecognition) {
        try {
            recognition = new SpeechRecognition();
            recognition.lang = "en-IN";
            recognition.continuous = false;
            recognition.interimResults = true;
            recognition.maxAlternatives = 1;

            recognition.onstart = () => {
                voiceStatus.textContent = "Listening... Speak now!";
            };
            recognition.onresult = event => {
                let finalText = "";
                let interimText = "";
                for (let i = 0; i < event.results.length; i++) {
                    const result = event.results[i];
                    if (result.isFinal) finalText += result[0].transcript + " ";
                    else interimText += result[0].transcript + " ";
                }
                transcript = finalText.trim();
                if (submitVoice) userQuestion.value = (finalText + interimText).trim();
                voiceStatus.textContent = transcript ? "You said: " + transcript : "Listening: " + interimText.trim();
                // Submit only after recognition ends, so the app won't hear its own reply.
            };
            recognition.onerror = event => {
                voiceError = true;
                const messages = {
                    "not-allowed": "Microphone permission denied. Allow microphone access in your browser settings and try again.",
                    "service-not-allowed": "Your browser blocked speech recognition. Try Chrome and check permissions.",
                    "audio-capture": "No microphone detected. Connect or enable your microphone and try again.",
                    "no-speech": "I didn't hear anything. Tap Ask or the microphone and speak again.",
                    "network": "Speech service couldn't connect. Check your internet connection and try again.",
                    "aborted": "Listening stopped."
                };
                if (!pendingQuestion) voiceStatus.textContent = messages[event.error] || "Voice recognition failed. Please try again.";
            };
            recognition.onend = () => {
                setListening(false);
                if (pendingQuestion) {
                    const question = pendingQuestion;
                    pendingQuestion = null;
                    userQuestion.value = "";
                    voiceStatus.textContent = voiceHint;
                    onQuestion(question);
                    return;
                }
                if (transcript && submitVoice && !voiceError) {
                    const question = transcript;
                    userQuestion.value = "";
                    voiceStatus.textContent = "You said: " + question;
                    onQuestion(question);
                } else if (!voiceError) {
                    voiceStatus.textContent = "I didn't catch that. Tap Ask or the microphone to try again.";
                }
                transcript = "";
            };
        } catch (error) {
            recognition = null;
        }
    }

    if (!recognition) {
        voiceButton.disabled = true;
        voiceStatus.textContent = "Voice recognition is unavailable in this browser. You can still type weather questions.";
    }

    function submitQuestion(question) {
        if (isBusy() || !question.trim()) return;
        if (voiceActive) {
            pendingQuestion = question.trim();
            submitVoice = false;
            try { recognition.abort(); }
            catch (error) {
                setListening(false);
                pendingQuestion = null;
                userQuestion.value = "";
                onQuestion(question);
            }
            return;
        }
        userQuestion.value = "";
        onQuestion(question);
    }

    return {
        toggle() {
            if (voiceActive) stopListening();
            else startListening();
        },
        stop: stopListening,
        submit: submitQuestion,
        isActive: () => voiceActive,
        isSupported: () => Boolean(recognition)
    };
}
