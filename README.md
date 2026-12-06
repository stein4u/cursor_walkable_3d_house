# MY HOME 3D Scroll Tour

Procedural Three.js apartment scroll tour (no external textures/models). Built from `cursor_myhome` floorplan specs.

## Local

```bash
npm install
npm run dev
npm run build
```

## Netlify (free)

Same setup as `cursor_steinpark_webpage`:

1. Connect this GitHub repo in Netlify (**Add new project → Import from GitHub**).
2. Build settings come from `netlify.toml`:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Node: `22`
3. Deploy. Later pushes to `master` auto-publish.

One-click start (while logged into Netlify):

https://app.netlify.com/start/deploy?repository=https://github.com/stein4u/cursor_walkable_3d_house

## GitHub

https://github.com/stein4u/cursor_walkable_3d_house
