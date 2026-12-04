package com.example.pharmacy;

import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.rag.DefaultRetrievalAugmentor;
import dev.langchain4j.rag.RetrievalAugmentor;
import dev.langchain4j.rag.content.retriever.EmbeddingStoreContentRetriever;
import dev.langchain4j.store.embedding.EmbeddingStore;
import jakarta.enterprise.context.ApplicationScoped;
import java.util.function.Supplier;

/** Plugs the top-3 embedding retriever into the AI service. */
@ApplicationScoped
public class PharmacyRetrieval implements Supplier<RetrievalAugmentor> {

    private final RetrievalAugmentor augmentor;

    PharmacyRetrieval(EmbeddingStore<TextSegment> store, EmbeddingModel embeddings) {
        this.augmentor = DefaultRetrievalAugmentor.builder()
                .contentRetriever(EmbeddingStoreContentRetriever.builder()
                        .embeddingStore(store)
                        .embeddingModel(embeddings)
                        .maxResults(3)
                        .minScore(0.3)
                        .build())
                .build();
    }

    @Override
    public RetrievalAugmentor get() {
        return augmentor;
    }
}
