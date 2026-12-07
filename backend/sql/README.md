# Scripts de base de datos

Estos scripts están pensados para la base de pruebas de SQL Server configurada en `backend/.env`. El catálogo NANDA incluye datos académicos de demostración; no es un catálogo clínico validado para decisiones de atención.

## Preparar las tablas y procedimientos

1. Comprueba que SQL Server esté accesible y que `backend/.env` tenga los valores correctos para `DB_SERVER`, `DB_NAME`, `DB_USER` y `DB_PASSWORD`.
2. Desde el explorador de archivos, abre `setup-database.bat` en la raíz del proyecto, o ejecuta `npm run db:setup` desde la terminal.
3. Lee el nombre de la base que muestra el programa y escríbelo exactamente para confirmar.
4. Espera a que termine. El programa ejecuta los scripts en orden y verifica que existan las 11 tablas del módulo.

Orden de ejecución:

1. `001-crear-tablas-notas.sql`: script consolidado (reúne los antiguos scripts numerados) que crea `NotaEnfermeria` (cabecera de hoja) + `NotaEnfermeriaDetalle` (evoluciones SOAPIE con `WongBakerInicio` y `WongBakerEvaluacion`), `NotaEnfermeriaSignosVitales`, `BalanceHidrico` + `BalanceHidricoDetalle`, `KardexEnfermeria` + `KardexCuidado` + `KardexMedicamento` y sus índices.
2. `catalogo-nanda.sql`: crea `Catalogo_NANDA` (solo NANDA, sin NOC ni NIC) con sus registros base y la tabla `NotaEnfermeriaDiagnostico`.
3. `nota-enfermeria-plan-servicio.sql`: crea `NotaEnfermeriaPlanServicio` para los CPT asociados a cada nota.
4. `sp-modulo-enfermeria.sql`: instala los 21 procedimientos almacenados (`usp_*`) del módulo de enfermería.

El ejecutor es idempotente y no borra tablas ni datos existentes. Si el entorno restaura la base diariamente, basta con volver a ejecutar `npm run db:setup` o correr los 4 scripts en ese orden en SSMS.
