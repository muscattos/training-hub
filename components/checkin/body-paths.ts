/**
 * SVG shapes of the body map (viewBox 0 0 200 400). Paired regions are drawn once
 * for the half on the viewer's left and mirrored around x = 100.
 *
 * Front view: the viewer's left is the athlete's RIGHT side (like looking at someone).
 * Back view:  the viewer's left is the athlete's LEFT side.
 */

export type Shape = { part: string; d: string };
export type View = "front" | "back";

const HEAD = "M100 9 C110 9 117 18 117 30 C117 42 110 51 100 51 C90 51 83 42 83 30 C83 18 90 9 100 9 Z";

// Arms are the same outline on both views.
const UPPER_ARM = "M52 99 C56 97 62 96 66 97 C67 108 65 120 62 130 L48 128 C47 118 48 108 52 99 Z";
const ELBOW = "M48 130 L62 132 C62 137 61 141 60 145 L46 143 C46 139 47 134 48 130 Z";
const FOREARM = "M46 145 L60 147 C59 160 56 174 53 186 L42 184 C41 171 43 157 46 145 Z";
const HAND =
  "M42 186 L53 188 C55 194 56 202 54 210 C52 218 47 222 43 220 C39 216 38 208 38 200 C38 194 40 190 42 186 Z";
const KNEE = "M74 259 C80 261 86 260 91 252 C93 260 93 270 92 280 C86 284 79 284 75 280 C73 273 73 266 74 259 Z";

export const SHAPES: Record<View, { central: Shape[]; paired: Shape[] }> = {
  front: {
    central: [
      { part: "head", d: HEAD },
      { part: "neck", d: "M91 50 C92 55 92 59 89 64 L111 64 C108 59 108 55 109 50 C104 54 96 54 91 50 Z" },
      {
        part: "abs",
        d: "M72 109 C80 114 92 114 100 111 C108 114 120 114 128 109 C129 122 129 138 127 152 C118 158 82 158 73 152 C71 138 71 122 72 109 Z",
      },
    ],
    paired: [
      {
        part: "shoulder",
        d: "M88 65 C77 65 66 67 59 73 C53 79 51 88 52 97 C56 95 63 94 69 96 C69 87 74 79 80 74 C83 71 86 68 88 65 Z",
      },
      {
        part: "chest",
        d: "M90 66 L99 67 L99 108 C92 112 82 112 74 108 C71 104 70 99 71 94 C72 86 76 79 82 74 C85 71 87 68 90 66 Z",
      },
      { part: "biceps", d: UPPER_ARM },
      { part: "elbow", d: ELBOW },
      { part: "forearm", d: FOREARM },
      { part: "hand", d: HAND },
      {
        part: "groin",
        d: "M73 154 C82 160 92 161 99 161 L99 179 C97 185 94 189 91 193 C83 186 75 178 69 170 C70 164 71 159 73 154 Z",
      },
      {
        part: "quad",
        d: "M68 173 C74 181 82 189 89 196 C90 214 90 232 89 250 C86 256 80 258 74 257 C69 240 66 220 66 200 C66 190 67 181 68 173 Z",
      },
      { part: "adductor", d: "M92 195 C95 191 98 186 99 182 C99 200 97 224 92 248 C91 230 91 212 92 195 Z" },
      { part: "knee", d: KNEE },
      { part: "shin", d: "M74 283 C80 287 87 287 93 283 C95 300 93 325 89 352 L79 352 C76 330 72 305 74 283 Z" },
      { part: "ankle", d: "M79 354 L88 354 C89 359 89 364 89 368 L78 368 C78 364 78 359 79 354 Z" },
      { part: "foot", d: "M78 370 L89 370 C92 378 94 386 92 393 C86 396 76 396 70 393 C70 386 74 378 78 370 Z" },
    ],
  },
  back: {
    central: [
      { part: "head", d: HEAD },
      {
        part: "traps",
        d: "M90 50 C96 54 104 54 110 50 C112 57 116 62 124 66 C131 69 137 71 141 74 L100 96 L59 74 C63 71 69 69 76 66 C84 62 88 57 90 50 Z",
      },
      {
        part: "lower_back",
        d: "M72 123 C82 130 92 131 100 129 C108 131 118 130 128 123 C129 135 129 146 128 156 C118 160 82 160 72 156 C71 146 71 135 72 123 Z",
      },
    ],
    paired: [
      { part: "shoulder", d: "M58 77 L76 85 C71 88 68 92 66 96 C62 94 56 95 52 97 C51 89 53 82 58 77 Z" },
      {
        part: "upper_back",
        d: "M79 87 L99 99 L99 126 C90 129 80 127 72 121 C69 113 67 105 68 99 C70 94 74 90 79 87 Z",
      },
      { part: "triceps", d: UPPER_ARM },
      { part: "elbow", d: ELBOW },
      { part: "forearm", d: FOREARM },
      { part: "hand", d: HAND },
      {
        part: "glute",
        d: "M72 159 C82 162 92 163 99 162 L99 193 C92 200 80 200 72 194 C68 186 67 176 68 168 C69 164 70 161 72 159 Z",
      },
      {
        part: "hamstring",
        d: "M70 198 C78 203 90 203 98 196 C97 215 94 235 91 251 C86 256 80 258 74 257 C69 240 67 218 70 198 Z",
      },
      { part: "knee_back", d: KNEE },
      {
        part: "calf",
        d: "M74 283 C80 287 87 287 93 283 C97 297 96 313 92 327 C90 335 88 341 87 347 L80 347 C78 341 75 334 73 327 C70 313 70 297 74 283 Z",
      },
      { part: "achilles", d: "M80 349 L86 349 C87 356 88 362 89 368 L78 368 C79 362 79 356 80 349 Z" },
      { part: "heel", d: "M78 370 L89 370 C91 378 92 386 90 392 C86 395 80 395 76 392 C75 386 76 378 78 370 Z" },
    ],
  },
};

/** Side of the athlete for the shape drawn on the viewer's left. */
export const LEFT_DRAWN_SIDE: Record<View, "l" | "r"> = { front: "r", back: "l" };

export const MIRROR = "matrix(-1 0 0 1 200 0)";
