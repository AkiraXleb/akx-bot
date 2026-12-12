# Seguridad / Security

**ES:** Si encuentras una vulnerabilidad, **no abras un issue público**: usa *Security → Report a vulnerability* en la pestaña de GitHub de este repositorio.

**EN:** If you find a vulnerability, **don't open a public issue**: use *Security → Report a vulnerability* on this repository's GitHub tab.

## Qué protege el bot / What the bot protects

- Solo responde en chats privados activados con `.akx on`; nunca en grupos. / Only answers in private chats enabled with `.akx on`; never in groups.
- Los links se pasan a yt-dlp como argumentos (sin shell) y solo se aceptan TikTok, YouTube, Instagram y X. / Links are passed to yt-dlp as arguments (no shell) and only TikTok, YouTube, Instagram and X are accepted.
- `auth/` (sesión de WhatsApp), `data/` y `cookies.txt` **nunca** se suben a git. Quien los tenga controla tu cuenta: no los compartas. / `auth/` (WhatsApp session), `data/` and `cookies.txt` are **never** committed. Whoever has them controls your account: don't share them.
