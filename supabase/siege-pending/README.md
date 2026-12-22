# Siege migrations, not released

Files in `supabase/migrations` are applied to production by a push to `main`. Siege is hidden (`constants/SiegeFlag.ts`),
so its migrations wait here. To release Siege: rename them to versions newer than the last applied one, keep their order,
move them back to `supabase/migrations` and update the paths in `constants/CampApi.test.ts`, `CampHero.test.ts` and
`SiegeEvent.test.ts`.
The database checks in `tests/` go back to `supabase/tests`.
