import 'package:core/core.dart';
import 'package:core_ui/core_ui.dart';
import 'package:example_crud/src/domain/usecases/add_todo.dart';
import 'package:example_crud/src/presentation/bloc/todos_bloc.dart';
import 'package:example_crud/src/presentation/bloc/todos_event.dart';
import 'package:example_crud/src/presentation/bloc/todos_state.dart';
import 'package:feature_kit/feature_kit.dart';
import 'package:flutter/material.dart';
import 'package:l10n/l10n.dart';

class TodosPage extends StatelessWidget {
  const new({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => context.di<TodosBloc>()..add(const TodosRequested()),
    child: const _TodosView(),
  );
}

class _TodosView extends StatelessWidget {
  const new();

  Future<void> _add(BuildContext context) async {
    final bloc = context.read<TodosBloc>();
    final title = await showDialog<String>(
      context: context,
      builder: (_) => const _NewTodoDialog(),
    );
    if (title != null) bloc.add(TodoAdded(title));
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(context.l10n.example_crud_title)),
    floatingActionButton: FloatingActionButton(
      key: const Key('todos_add'),
      tooltip: context.l10n.example_crud_add,
      onPressed: () => _add(context),
      child: const Icon(Icons.add),
    ),
    body: BlocConsumer<TodosBloc, TodosState>(
      listenWhen: (a, b) =>
          b.status == LoadStatus.ready &&
          b.failure != null &&
          a.failure != b.failure,
      listener: (context, state) => ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(switch (state.failure!) {
            ValidationFailure(code: AddTodo.titleLength) =>
              context.l10n.example_crud_title_length,
            final f => f.localizedMessage(context),
          }),
        ),
      ),
      builder: (context, state) => switch (state.status) {
        LoadStatus.initial || LoadStatus.loading => const LoadingView(),
        LoadStatus.failure => ErrorView.failure(
          state.failure!,
          onRetry: () => context.read<TodosBloc>().add(const TodosRequested()),
        ),
        LoadStatus.ready when state.todos.isEmpty => const EmptyView(),
        LoadStatus.ready => ListView(
          children: [
            for (final todo in state.todos)
              Dismissible(
                key: ValueKey(todo.id),
                direction: DismissDirection.endToStart,
                background: ColoredBox(
                  color: context.colors.errorContainer,
                  child: const Align(
                    alignment: Alignment.centerRight,
                    child: Padding(
                      padding: EdgeInsets.all(AppSpacing.md),
                      child: Icon(Icons.delete_outline),
                    ),
                  ),
                ),
                onDismissed: (_) =>
                    context.read<TodosBloc>().add(TodoDeleted(todo.id)),
                child: CheckboxListTile(
                  value: todo.done,
                  title: Text(todo.title),
                  onChanged: (_) =>
                      context.read<TodosBloc>().add(TodoToggled(todo)),
                ),
              ),
          ],
        ),
      },
    ),
  );
}

class _NewTodoDialog extends StatefulWidget {
  const new();

  @override
  State<_NewTodoDialog> createState() => _NewTodoDialogState();
}

class _NewTodoDialogState extends State<_NewTodoDialog> {
  final _form = GlobalKey<FormState>();
  final _title = TextEditingController();

  @override
  void dispose() {
    _title.dispose();
    super.dispose();
  }

  void _submit() {
    if (_form.currentState!.validate()) Navigator.pop(context, _title.text);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return AlertDialog(
      title: Text(l10n.example_crud_add),
      content: Form(
        key: _form,
        child: TextFormField(
          key: const Key('todos_title_field'),
          controller: _title,
          autofocus: true,
          decoration: InputDecoration(hintText: l10n.example_crud_new_hint),
          validator: (v) => (v ?? '').trim().isEmpty
              ? l10n.example_crud_title_required
              : null,
          onFieldSubmitted: (_) => _submit(),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(context),
          child: Text(l10n.common_cancel),
        ),
        FilledButton(
          key: const Key('todos_save'),
          onPressed: _submit,
          child: Text(l10n.common_save),
        ),
      ],
    );
  }
}
