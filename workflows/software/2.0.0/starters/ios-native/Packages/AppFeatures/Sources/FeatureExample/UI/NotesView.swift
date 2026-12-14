import CoreUI
import SwiftUI

struct NotesView: View {
    @State private var viewModel: NotesViewModel
    @State private var draft: NoteDraft?

    init(repository: any NoteRepository) {
        _viewModel = State(initialValue: NotesViewModel(repository: repository))
    }

    var body: some View {
        LoadStateView(
            viewModel.state,
            emptyTitle: Text("No Notes", bundle: .module),
            emptySystemImage: "note.text",
            isEmpty: \.isEmpty,
            retry: { Task { await viewModel.load() } }
        ) { notes in
            List {
                ForEach(notes) { note in
                    Button { draft = NoteDraft(note) } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(note.title).font(.headline)
                            if !note.body.isEmpty {
                                Text(note.body).font(.subheadline).foregroundStyle(.secondary).lineLimit(2)
                            }
                        }
                    }
                    .foregroundStyle(.primary)
                    .accessibilityIdentifier("notes.row.\(note.title)")
                }
                .onDelete { offsets in
                    let ids = offsets.map { notes[$0].id }
                    Task { await viewModel.delete(ids: ids) }
                }
            }
        }
        .navigationTitle(Text("Notes", bundle: .module))
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button { draft = NoteDraft() } label: {
                    Label { Text("New Note", bundle: .module) } icon: { Image(systemName: "square.and.pencil") }
                }
                .accessibilityIdentifier("notes.add")
            }
        }
        .sheet(item: $draft) { draft in
            NoteEditorView(draft: draft) { title, body in
                await viewModel.save(id: draft.noteID, title: title, body: body)
            }
        }
        .alert(
            Text("Something went wrong", bundle: .module),
            isPresented: Binding(get: { viewModel.errorMessage != nil }, set: { if !$0 { viewModel.errorMessage = nil } })
        ) {
            Button { } label: { Text("OK", bundle: .module) }
        } message: {
            Text(viewModel.errorMessage ?? "")
        }
        .task { await viewModel.load() }
    }
}

struct NoteDraft: Identifiable {
    let id = UUID()
    let noteID: UUID?
    let title: String
    let body: String

    init(_ note: Note? = nil) {
        noteID = note?.id
        title = note?.title ?? ""
        body = note?.body ?? ""
    }
}

struct NoteEditorView: View {
    @Environment(\.dismiss) private var dismiss
    @State private var title: String
    @State private var text: String
    @State private var isSaving = false
    private let isNew: Bool
    private let onSave: (String, String) async -> Bool

    init(draft: NoteDraft, onSave: @escaping (String, String) async -> Bool) {
        _title = State(initialValue: draft.title)
        _text = State(initialValue: draft.body)
        isNew = draft.noteID == nil
        self.onSave = onSave
    }

    var body: some View {
        NavigationStack {
            Form {
                TextField(text: $title) { Text("Title", bundle: .module) }
                    .accessibilityIdentifier("editor.title")
                TextField(text: $text, axis: .vertical) { Text("Body", bundle: .module) }
                    .lineLimit(3...8)
                    .accessibilityIdentifier("editor.body")
            }
            .navigationTitle(isNew ? Text("New Note", bundle: .module) : Text("Edit Note", bundle: .module))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button { dismiss() } label: { Text("Cancel", bundle: .module) }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button {
                        isSaving = true
                        Task {
                            if await onSave(title, text) { dismiss() }
                            isSaving = false
                        }
                    } label: { Text("Save", bundle: .module) }
                    .disabled(isSaving || title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    .accessibilityIdentifier("editor.save")
                }
            }
        }
    }
}
