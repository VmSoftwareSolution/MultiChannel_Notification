# mcn-ui

Panel de administración del sistema de notificaciones multi-canal (Angular 22).

## Estructura

```
src/app/
  auth/              autenticación y guards
  components/atoms/  componentes de UI reutilizables
  config/            configuración de la aplicación
  features/          una carpeta por funcionalidad (alertas, canales, plantillas...)
                     cada una con api/, components/, views/ y su estado
  layout/            estructura general (encabezado, menú)
  services/http/     cliente HTTP e interceptores
  utils/             utilidades y constantes
```

## Comandos

Desde la raíz del repositorio:

```bash
npm run ui:start    # http://localhost:4200
npm run ui:test     # pruebas unitarias (Vitest)
npm run ui:lint     # ESLint
npm run ui:format   # Prettier
```
