# MultiChannel Notification

Sistema centralizado de alertas multi-canal (WhatsApp, email y SMS). Este repositorio es un monorepo con:

| Carpeta       | Contenido                                                                 |
| ------------- | ------------------------------------------------------------------------- |
| `mcn-back/`   | Backend en .NET 10 con arquitectura hexagonal + CQRS (plantilla KoralAT). |
| `mcn-ui/`     | Panel de administración en Angular.                                       |
| `mcn-script/` | Scripts de base de datos (`ddl/` y `dml/`).                               |
| `scripts/`    | Scripts de soporte del repositorio (instalación de herramientas y hooks). |

## Requisitos

- Node.js 22.12 o superior (ver `.nvmrc`).
- .NET SDK 10 (ver `mcn-back/global.json`).
- Git.

## Primeros pasos

```bash
git clone https://github.com/VmSoftwareSolution/MultiChannel_Notification.git
cd MultiChannel_Notification
npm install
```

`npm install` hace todo lo necesario:

1. Instala las dependencias del panel Angular (es un workspace de npm, por eso hay un solo `package-lock.json` en la raíz).
2. Instala los hooks de Lefthook en `.git/hooks`.
3. Descarga gitleaks en `.tools/` (versión fija y con verificación de checksum).

No hace falta ningún paso extra.

## Comandos útiles

| Comando                | Qué hace                                                           |
| ---------------------- | ------------------------------------------------------------------ |
| `npm run ui:start`     | Levanta el panel en `http://localhost:4200`.                       |
| `npm run ui:test`      | Pruebas unitarias del panel (Vitest).                              |
| `npm run ui:lint`      | ESLint del panel.                                                  |
| `npm run back:test`    | Pruebas unitarias y de arquitectura del backend.                   |
| `npm run format`       | Formatea todo (Prettier en el panel, dotnet format en el backend). |
| `npm run secrets:scan` | Busca secretos en todo el historial del repositorio.               |

## Hooks de commit locales

Los hooks se definen en `lefthook.yml` y se instalan solos con `npm install`.

| Hook         | Qué revisa                                                                                      | ¿Bloquea?      |
| ------------ | ----------------------------------------------------------------------------------------------- | -------------- |
| `pre-commit` | Secretos con gitleaks en lo que está en stage.                                                  | Sí             |
| `pre-commit` | Formato C# con `dotnet format --verify-no-changes` (solo si hay `.cs` en stage).                | Sí             |
| `pre-commit` | Formato con Prettier y reglas con ESLint en el panel (solo si hay archivos del panel en stage). | Sí             |
| `commit-msg` | Que el mensaje siga [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/).     | No, solo avisa |
| `pre-push`   | Pruebas unitarias y de arquitectura del backend y pruebas unitarias del panel, en paralelo.     | Sí             |

### Convención de mensajes

```
<tipo>(<alcance>): <descripción>
```

- Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Alcances sugeridos: `back`, `ui`, `script`, `repo`, `ci`, `deps`.
- Ejemplo: `feat(back): agregar envío de recordatorios por WhatsApp`.

Si el mensaje no cumple, commitlint muestra el aviso y el commit sigue.

### Pruebas en el pre-push

- Backend: `dotnet test --filter "Category!=Integration"`. Las pruebas unitarias llevan `[Trait("Category", "Unit")]`, las de arquitectura `[Trait("Category", "Architecture")]` y las de integración `[Trait("Category", "Integration")]` (estas últimas no corren en el hook).
- Panel: `ng test --watch=false`.

Cada prueba corre solo si el push trae cambios en su carpeta (`mcn-back/` o `mcn-ui/`), así un push que solo toca el panel no espera al backend. La meta es que el pre-push termine en menos de 1 minuto. Si una prueba nueva es lenta (base de datos, red, contenedores), márcala como `Integration`.

### Cuando el hook encuentra un problema

- Formato C#: `npm run back:format` y vuelve a agregar los archivos.
- Formato o lint del panel: `npm run ui:format` y revisa lo que reporte ESLint.
- Secreto detectado: quítalo del código y usa variables de entorno o el gestor de secretos. Si es un falso positivo, agrega `gitleaks:allow` como comentario en esa línea o regístralo en `.gitleaksignore`.
- Saltarse los hooks (`git commit --no-verify` o `LEFTHOOK=0`) solo en casos justificados; el CI debe volver a correr las mismas revisiones.

## CI en los pull requests

Cada PR hacia `develop` o `main` corre [`ci.yml`](.github/workflows/ci.yml):

| Job | Cuándo corre | Qué revisa |
| --- | --- | --- |
| `cambios` | Siempre | Qué carpetas cambió el PR ([`scripts/ci/detect-changed-areas.mjs`](scripts/ci/detect-changed-areas.mjs)). |
| `repo` | Siempre | Secretos con gitleaks en los commits del PR y pruebas de `scripts/` (en `scripts/ci/tests/`). |
| `back` | Si cambia `mcn-back/` | Formato, build sin advertencias (incluye paquetes con vulnerabilidades conocidas), pruebas sin `Integration` y cobertura. |
| `ui` | Si cambia `mcn-ui/` | Prettier, ESLint, build, pruebas y cobertura. |
| `ci-ok` | Siempre | Que cada job terminó como debía. **Es el único check obligatorio** en la protección de `develop` y `main`. |

- Un cambio fuera de `mcn-back/`, `mcn-ui/` y la documentación de la raíz (`*.md`, `docs/`) corre todo. Si no se puede calcular el diff, también corre todo.
- **Cobertura:** se exige sobre las líneas que agrega o modifica el PR, no sobre todo el proyecto. El mínimo y los archivos excluidos están en [`scripts/ci/diff-coverage.config.json`](scripts/ci/diff-coverage.config.json); cambiarlos pasa por un PR. El resumen del job muestra las líneas sin cubrir.
- Solo se reintenta lo que depende de la red (restaurar paquetes, descargar gitleaks). Las pruebas no se reintentan: una prueba que falla a veces es un bug que hay que arreglar.
- Las dependencias se actualizan con [Dependabot](.github/dependabot.yml) cada lunes. MediatR y FluentAssertions quedan fuera de sus versiones mayores con licencia comercial.

### Consumo estimado de minutos

Estimación por corrida, con caché y redondeando cada job al minuto como factura GitHub: ~10 minutos si el PR toca todo, ~7 solo backend y ~6 solo panel. Con 2.000 minutos alcanza para unas 200 corridas completas al mes; `concurrency` cancela la corrida anterior cuando llega un push nuevo al mismo PR. Mientras el repositorio sea público, los minutos de los runners estándar no se cobran.
