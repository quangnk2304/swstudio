/// Reference feature showing the full stack: entity, repository, use cases,
/// DTO, remote + fake data source, Bloc with events, page and tests.
/// `/bootstrap-project` deletes it once real features exist.
library;

export 'src/example_crud_module.dart'
    show ExampleCrudModule, TodoRoutes, exampleCrudEnabled, exampleCrudMockApi;
