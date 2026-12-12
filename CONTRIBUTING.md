# Contribuir / Contributing

¡Gracias por querer ayudar! / Thanks for helping!

**Crear un comando es crear un archivo.** Copia `commands/_plantilla.js.txt` como `commands/micomando.js`, cambia el nombre y escribe `run(ctx)`. Se carga solo y aparece en `.menu`.
**A command is just a file.** Copy `commands/_plantilla.js.txt` to `commands/mycommand.js`, change the name and write `run(ctx)`. It loads by itself and shows up in `.menu`.

## Reglas / Rules

1. **Textos en español e inglés** dentro de `i18n` (`ctx.t('clave')`). / **Texts in Spanish and English** inside `i18n`.
2. Los comandos pesados llevan `heavy: true` (límite por minuto). / Heavy commands get `heavy: true`.
3. Agrega una prueba en `tests/handler.test.js` y corre `npm test`. / Add a test and run `npm test`.
4. **Nada personal en el repo:** ni números, ni correos, ni `auth/`, ni `cookies.txt`. Hay una prueba que lo vigila. / **Nothing personal in the repo**; a test checks this.
5. Commits pequeños y con mensaje claro. / Small commits with clear messages.
