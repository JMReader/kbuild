---
name: kbuild-ui-sync
description: Gobierno de DESIGN.md, /ui y skills UI reales.
---
# kbuild-ui-sync

Leé `DESIGN.md` antes de crear UI. Revisá primero el catálogo `/ui`: si falta un componente compartido, crealo ahí con estados `default/loading/empty/error` antes de usarlo. Nada de controles ad-hoc duplicados. Corré `kbuild ui-skills sync` para cargar solo skills de librerías realmente instaladas y mantener tokens coherentes.
