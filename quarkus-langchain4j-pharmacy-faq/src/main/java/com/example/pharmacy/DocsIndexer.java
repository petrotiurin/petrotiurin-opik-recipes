package com.example.pharmacy;

import dev.langchain4j.data.document.Document;
import dev.langchain4j.data.document.DocumentSplitter;
import dev.langchain4j.data.document.Metadata;
import dev.langchain4j.data.document.splitter.DocumentSplitters;
import dev.langchain4j.data.segment.TextSegment;
import dev.langchain4j.model.embedding.EmbeddingModel;
import dev.langchain4j.store.embedding.EmbeddingStore;
import dev.langchain4j.store.embedding.EmbeddingStoreIngestor;
import dev.langchain4j.store.embedding.inmemory.InMemoryEmbeddingStore;
import io.quarkus.runtime.StartupEvent;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.event.Observes;
import jakarta.enterprise.inject.Produces;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;

/** Embeds the offline docs/ corpus into an in-memory store at startup. */
@ApplicationScoped
public class DocsIndexer {

    private final InMemoryEmbeddingStore<TextSegment> store = new InMemoryEmbeddingStore<>();

    @Produces
    @ApplicationScoped
    EmbeddingStore<TextSegment> store() {
        return store;
    }

    void index(@Observes StartupEvent event, EmbeddingModel embeddings) throws IOException {
        DocumentSplitter splitter = DocumentSplitters.recursive(700, 80);
        EmbeddingStoreIngestor ingestor = EmbeddingStoreIngestor.builder()
                .documentSplitter(splitter)
                .embeddingModel(embeddings)
                .embeddingStore(store)
                .build();
        try (Stream<Path> files = Files.list(Path.of("docs"))) {
            List<Document> docs = files.filter(p -> p.toString().endsWith(".md")).sorted()
                    .map(p -> {
                        try {
                            return Document.from(Files.readString(p),
                                    Metadata.from("source", p.getFileName().toString()));
                        } catch (IOException e) {
                            throw new IllegalStateException(e);
                        }
                    }).toList();
            ingestor.ingest(docs);
            System.out.println("Indexed " + docs.size() + " docs from docs/");
        }
    }
}
