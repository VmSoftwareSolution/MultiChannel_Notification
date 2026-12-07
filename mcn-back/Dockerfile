# Etapa de compilación
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app

# Copiar archivos de la solución y proyectos
COPY MultiChannel.slnx global.json nuget.config Directory.Build.props Directory.Packages.props ./
COPY Api/*.csproj Api/
COPY Application/*.csproj Application/
COPY Core/*.csproj Core/
COPY Infrastructure/*.csproj Infrastructure/
COPY Test/*.csproj Test/

# Restaurar dependencias de toda la solución
RUN dotnet restore MultiChannel.slnx

# Copiar el resto de los archivos
COPY . .

# Construir la aplicación
RUN dotnet publish Api/Api.csproj -c Release -o /out --no-restore

# Etapa de ejecución
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /out ./

ENTRYPOINT ["dotnet", "Api.dll"]
