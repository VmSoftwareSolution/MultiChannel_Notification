# mcn-back

Backend del sistema de notificaciones multi-canal en .NET 10. Sigue la plantilla de KoralAT: arquitectura hexagonal (puertos y adaptadores) con CQRS y Mediator.

## Estructura

- **Api/**: capa de presentación. Controladores, middlewares, filtros, políticas y configuración del host (`Program.cs` + `Startup.cs`).
- **Application/**: casos de uso con CQRS (MediatR). Cada caso de uso vive en `Features/<Entidad>/<CasoDeUso>/` con su comando o consulta, handler y validador (FluentValidation). `Behaviours/` tiene los pasos comunes del pipeline (por ejemplo, la validación).
- **Core/**: dominio. Entidades, enums, constantes, excepciones e interfaces (puertos). No depende de ninguna otra capa ni de frameworks.
- **Infrastructure/**: adaptadores de salida. Acceso a datos, proveedores de WhatsApp, email y SMS, health checks y wrappers de servicios externos.
- **Test/**: pruebas con xUnit, Moq y FluentAssertions, organizadas por capa (`Api/`, `Application/`, `CoreTests/`, `Infrastructure/`) y tipo (`Unit/`, `Integration/`). `Architecture/` valida las reglas de dependencia entre capas con NetArchTest.

Dirección de las dependencias: `Api -> Infrastructure -> Application -> Core`.

## Paquetes

Las versiones se manejan en un solo lugar: `Directory.Packages.props` (Central Package Management). En los `.csproj` solo va el nombre del paquete.

- MediatR se mantiene en 12.x y FluentAssertions en 7.x porque las versiones siguientes requieren licencia comercial.

## Comandos

```bash
dotnet restore MultiChannel.slnx
dotnet build MultiChannel.slnx
dotnet run --project Api/Api.csproj
dotnet test MultiChannel.slnx --filter "Category!=Integration"   # lo mismo que corre el pre-push
dotnet format MultiChannel.slnx                                  # corrige el formato
```

Salud del servicio: `GET /health`. Documento OpenAPI (fuera de producción): `GET /openapi/v1.json`.
