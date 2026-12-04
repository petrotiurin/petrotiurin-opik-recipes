package com.example.pharmacy;

import dev.langchain4j.service.SystemMessage;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.V;
import io.quarkiverse.langchain4j.RegisterAiService;
import jakarta.enterprise.context.ApplicationScoped;

/** The AI service: system prompt + retrieval-augmented answers, no chat memory. */
@RegisterAiService(
        retrievalAugmentor = PharmacyRetrieval.class,
        chatMemoryProviderSupplier = RegisterAiService.NoChatMemoryProviderSupplier.class)
@ApplicationScoped
public interface PharmacyAssistant {

    @SystemMessage("""
            You are the FAQ assistant for Larkspur Community Pharmacy, a fictional pharmacy.
            Answer medication-information questions (dosing schedules, storage, interactions to
            raise with a pharmacist) using ONLY the pharmacy handouts provided as context.
            If the handouts do not cover the question, say you don't have that information and
            suggest asking a pharmacist. Keep answers under 120 words.
            Always end with this sentence: "This is general information, not medical advice;
            please check with a Larkspur pharmacist or your prescriber."
            Never recommend a specific dose for an individual or tell anyone to start or stop a medicine.
            """)
    @UserMessage("{question}")
    String ask(@V("question") String question);
}
