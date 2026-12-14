---
name: add-endpoint
description: Add or change a backend API call in a feature, through DTO, data source, repository, use case and presentation, with tests and fake data. Use when the user gives an endpoint, API contract or asks to load/send data from the server.
---

# Add an endpoint

Ask for the HTTP method, path, request and response JSON if not given.

1. **DTO** in `data/models/`: freezed + `fromJson`, `toEntity()`. Use
   `@JsonKey(name: ...)` for snake_case APIs. Run build_runner.
2. **Data source**: add the method to the `<Entity>RemoteDataSource`
   interface, implement it in `<Entity>Api` with the injected `Dio`
   (base URL, auth header and token refresh are already set; pass
   `Options(extra: {AuthInterceptor.skipAuth: true})` for public calls),
   and implement the fake with realistic data. Test the Api with
   `FakeHttpAdapter({'GET /path': (200, json)})` from test_utils.
3. **Repository**: interface method in `domain/repositories/` returning
   `Result<T>`, impl wraps the call in `guard(() async => ...)`. Map
   special status codes to specific `Failure`s if the UI must react.
4. **Use case** (`mason make usecase --feature <f> --name "<verb noun>" --method <repoMethod> --repository <entity> -o .`)
   with input validation. Invalid input returns
   `ValidationFailure(code)` with a `static const` code on the use case.
   The page maps the code to a `<feature>_` string. Domain code never
   holds user-facing text.
5. **Presentation**: add a freezed event, call the use case from its Bloc
   handler, handle
   every `Result` branch.
6. **Tests**: DTO parsing (including a missing field), repository success
   and failure mapping, use case, Bloc states per event (`blocTest`).
7. `melos run verify`.

Pagination, retries and caching: add only when the endpoint needs them.
