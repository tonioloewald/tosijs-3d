/*
TYPES FROM PACKAGES A CONSUMER MAY NOT HAVE.

`@babylonjs/gui` and `@babylonjs/materials` are optional peers, and the shipped
`.d.ts` of the main entry must compile without them: a package built on
tosijs-3d type-checks its own tarball with `skipLibCheck` off and only the
required peers installed, and one `import` of a missing package fails it.

So a type of theirs that shows in our API is named here, behind a marker that
SURVIVES into the `.d.ts` (a doc comment does; `//` is dropped). With the
package installed it is the exact type; without it, `any`. An import kept for
its side effects needs the same marker where it is written: `import 'x'` stays
in the `.d.ts`, and TypeScript 6 checks those too.

It is `@ts-ignore`, not `@ts-expect-error`, because there is no error to expect
where the package IS installed. `bin/smoke-consumer.ts` checks the result.
*/
/* eslint-disable @typescript-eslint/ban-ts-comment */

/** @ts-ignore: an optional peer; `any` where it is not installed. */
export type GUI3DManager = import('@babylonjs/gui').GUI3DManager

/** @ts-ignore: an optional peer; `any` where it is not installed. */
export type Button3D = import('@babylonjs/gui').Button3D

/** @ts-ignore: an optional peer; `any` where it is not installed. */
export type WaterMaterial = import('@babylonjs/materials').WaterMaterial
