# Agenda Comercial

App web instalável no smartphone (PWA) para gerenciar várias agendas, cada uma um espaço privado de um serviço ou empresa.

## Estado atual: protótipo
- Login com e-mail e senha; cadastro rápido do cliente (nome completo, e-mail, telefone, cidade, CPF, senha).
- Agendas com horário de funcionamento, duração e dias de atendimento.
- Equipe por convite (papéis dono e equipe); clientes entram pelo link ou código da agenda.
- Grade diária para marcar, editar e cancelar horários; o cliente vê só os próprios horários.
- Os dados ficam no `localStorage` do navegador. A próxima etapa troca isso por Supabase (auth + Postgres com RLS por agenda).

## Rodar localmente
```
python3 -m http.server 8000
```
Abra http://localhost:8000. Contas de exemplo (senha `123456`): ana@exemplo.com, bruno@exemplo.com (empresas) e carla@exemplo.com (cliente).
