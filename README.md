# ¡Felicidades! — Daniela, Harry y Elizabeth

Página web de celebración con video de cierre y lluvia interactiva de fuegos artificiales y confeti dorado.

## Archivos publicados en GitHub Pages

- `index.html`
- `styles.css`
- `app.js`
- `fireworks-web.mp4`
- `poster.jpg`
- `favicon.svg`
- `.nojekyll`

*(Las imágenes y el video original sin comprimir quedan excluidos en `.gitignore` para mantener el repositorio liviano.)*

## Cómo desplegar en GitHub Pages

1. Crea un repositorio nuevo en GitHub (por ejemplo, `felicidades`).
2. Inicializa Git y sube los archivos desde esta carpeta:

```powershell
git init -b main
git add .
git commit -m "Celebracion Daniela, Harry y Elizabeth"
git remote add origin https://github.com/TU_USUARIO/felicidades.git
git push -u origin main
```

3. En GitHub, entra a **Settings → Pages**:
   - En **Build and deployment → Source**, elige **GitHub Actions** (usará `.github/workflows/pages.yml` automáticamente), o bien **Deploy from a branch** (`main` / `(root)`).
4. En unos segundos el sitio quedará publicado en `https://TU_USUARIO.github.io/felicidades/`.
