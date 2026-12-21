import { getAIResponse } from "./assistant.js";
import { setupVoice } from "./voice.js";

function addMessage(chatBox, message, sender) {
    const bubble = document.createElement("div");
    bubble.className = sender === "user" ? "user-message" : "bot-message";
    bubble.textContent = message;
    chatBox.appendChild(bubble);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function speakAnswer(message) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(message);
    speech.lang = "en-IN";
    speech.rate = 0.95;
    window.speechSynthesis.speak(speech);
}

export function initChat() {
    const chatBox = document.getElementById("chatBox");
    const askAI = document.getElementById("askAI");
    const userQuestion = document.getElementById("userQuestion");
    const voiceButton = document.getElementById("voiceButton");
    const voiceStatus = document.getElementById("voiceStatus");
    const suggestionButtons = document.querySelectorAll(".suggestion");
    let answering = false;

    async function askAssistant(question) {
        question = question.trim();
        if (!question || answering) return;

        answering = true;
        askAI.disabled = true;
        voiceButton.disabled = true;
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        addMessage(chatBox, question, "user");
        try {
            const answer = await getAIResponse(question);
            addMessage(chatBox, answer, "bot");
            speakAnswer(answer);
        } catch (error) {
            addMessage(chatBox, "Sorry, something went wrong. Please try your question again.", "bot");
            console.error(error);
        } finally {
            answering = false;
            askAI.disabled = false;
            voiceButton.disabled = !voice.isSupported();
        }
    }

    const voice = setupVoice({
        voiceButton,
        voiceStatus,
        askAI,
        userQuestion,
        onQuestion: askAssistant,
        isBusy: () => answering
    });

    voiceButton.addEventListener("click", () => voice.toggle());

    askAI.addEventListener("click", () => {
        if (voice.isActive()) {
            voice.stop();
            return;
        }
        const question = userQuestion.value.trim();
        if (question) voice.submit(question);
        else voice.toggle();
    });

    userQuestion.addEventListener("keydown", event => {
        if (event.key === "Enter" && !event.isComposing) {
            event.preventDefault();
            if (voice.isActive()) voice.stop();
            else askAI.click();
        }
    });

    suggestionButtons.forEach(button => {
        button.addEventListener("click", () => voice.submit(button.textContent.trim()));
    });
}
