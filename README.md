# Agenda Comercial

App web instalável no smartphone (PWA) para gerenciar várias agendas, cada uma um espaço privado de um serviço ou empresa. Os dados e o login ficam no Supabase.

## O que faz
- Cadastro com e-mail e senha. O cliente informa nome completo, e-mail, telefone, cidade e CPF (para a nota de serviço); a empresa informa nome, e-mail e senha.
- Empresas criam agendas com horário de funcionamento, duração do atendimento e dias.
- Equipe entra por um link de convite que o dono envia pelo WhatsApp (papéis **dono** e **equipe**). Clientes entram pelo link ou código da agenda.
- Botões de WhatsApp (links `wa.me`, sem custo): confirmar ou lembrar um horário e conversar com o cliente. Abrem o WhatsApp com a mensagem pronta.
- Grade diária para marcar, editar e cancelar horários. O cliente vê só os próprios horários; os demais aparecem como "Ocupado".
- A privacidade é garantida no banco por regras RLS (`supabase/schema.sql`), não só na tela.

## Configurar o Supabase (uma vez)
1. No painel do Supabase, abra **SQL Editor → New query**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**.
2. Em **Authentication → URL Configuration**, coloque em **Site URL** o endereço do app (ex.: `https://adrieusnake.github.io/agenda-comercial/`) e adicione o mesmo endereço em **Redirect URLs**.
3. Desligue **Confirm email** (Authentication → Sign In / Providers → Email) para o cadastro entrar direto, sem e-mail de confirmação. Os convites de equipe são por link secreto, então não dependem do e-mail confirmado. O e-mail continua sendo usado para “Esqueci a senha” (o serviço de e-mail padrão do Supabase envia no máximo 2 e-mails por hora; para mais, configure um SMTP próprio).

A URL e a chave publicável estão em `app.js`. A chave publicável pode ficar no código; nunca coloque a chave `service_role`/secret aqui.

## Publicar
GitHub Pages: Settings → Pages → Deploy from a branch → `main` / `(root)`.

## Rodar localmente
```
python3 -m http.server 8000
```
Abra http://localhost:8000 (adicione `http://localhost:8000` às Redirect URLs do Supabase para testar a troca de senha).
