# Agenda Comercial

App web instalável no smartphone (PWA) para gerenciar várias agendas, cada uma um espaço privado de um serviço ou empresa. Os dados e o login ficam no Supabase.

## O que faz
- Cadastro com e-mail e senha. O cliente informa nome completo, e-mail, telefone, cidade e CPF (para a nota de serviço); a empresa informa nome, e-mail e senha.
- Empresas criam agendas com horário de funcionamento, duração do atendimento e dias.
- Equipe entra por convite (papéis **dono** e **equipe**). Clientes entram pelo link ou código da agenda.
- Grade diária para marcar, editar e cancelar horários. O cliente vê só os próprios horários; os demais aparecem como "Ocupado".
- A privacidade é garantida no banco por regras RLS (`supabase/schema.sql`), não só na tela.

## Configurar o Supabase (uma vez)
1. No painel do Supabase, abra **SQL Editor → New query**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**.
2. Em **Authentication → URL Configuration**, coloque em **Site URL** o endereço do app (ex.: `https://adrieusnake.github.io/agenda-comercial/`) e adicione o mesmo endereço em **Redirect URLs**.
3. Mantenha **Confirm email** ligado (Authentication → Sign In / Providers → Email). Os convites são pelo e-mail, então o e-mail precisa ser confirmado.

A URL e a chave publicável estão em `app.js`. A chave publicável pode ficar no código; nunca coloque a chave `service_role`/secret aqui.

## Publicar
GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.

## Rodar localmente
```
python3 -m http.server 8000
```
Abra http://localhost:8000 (adicione `http://localhost:8000` às Redirect URLs do Supabase para testar a confirmação de e-mail).
