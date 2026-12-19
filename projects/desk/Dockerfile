FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /app
COPY Desk.csproj Program.cs ./
RUN dotnet publish -c Release -o /output
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /output .
ENTRYPOINT ["dotnet","Desk.dll"]
