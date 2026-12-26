---
name: kbuild-ops
description: Mantenimiento y evolución segura del harness.
---
# kbuild-ops

Antes de modificar kbuild corré `kbuild eval` y guardá el resultado base. Actualizá `catalog/skills.lock.yaml` al sumar o cambiar skills, manteniendo categorías, stages y detectores. Sumá dominios o arquetipos con contratos explícitos y sin romper los existentes. Detectá drift comparando docs, catálogo, CLI y templates. Después del cambio repetí `kbuild eval`, `kbuild doctor` y tests; no aceptes regresiones ni umbrales relajados.
