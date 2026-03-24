/**
 * Emscripten Module interface for the YGOCore WASM build.
 *
 * Covers the parts of the Emscripten runtime we actually call from OcgCore.
 * The real module is larger; this captures the typed contract.
 */
export interface OcgCoreModule {
  // -------------------------------------------------------------------------
  // Emscripten runtime memory views
  // All typed arrays share the backing ArrayBuffer of WASM linear memory.
  // -------------------------------------------------------------------------
  HEAPU8: Uint8Array   // byte-level read/write (also used for arbitrary memcpy)
  HEAPU16: Uint16Array // uint16 view (for writing OCG_CardData.setcodes pointers)
  HEAPU32: Uint32Array // uint32 view
  HEAP32: Int32Array   // int32 view (for attack/defense signed fields)
  HEAPU64?: BigUint64Array // uint64 view — present only if BigInt64Array is available
  HEAP64?: BigInt64Array

  // -------------------------------------------------------------------------
  // Memory management
  // -------------------------------------------------------------------------
  /** Allocate `size` bytes in WASM heap. Returns pointer (uint32). */
  _malloc(size: number): number
  /** Free a previously allocated pointer. */
  _free(ptr: number): void

  // -------------------------------------------------------------------------
  // Direct C function exports (auto-exported by Emscripten when EXPORTED_FUNCTIONS is set)
  // -------------------------------------------------------------------------
  _OCG_GetVersion(majorPtr: number, minorPtr: number): void
  _OCG_CreateDuel(outDuelPtr: number, optionsPtr: number): number
  _OCG_DestroyDuel(duel: number): void
  _OCG_DuelNewCard(duel: number, infoPtr: number): void
  _OCG_StartDuel(duel: number): void
  _OCG_DuelProcess(duel: number): number
  _OCG_DuelGetMessage(duel: number, lengthPtr: number): number
  _OCG_DuelSetResponse(duel: number, bufferPtr: number, length: number): void
  _OCG_LoadScript(duel: number, bufferPtr: number, length: number, namePtr: number): number
  _OCG_DuelQueryCount(duel: number, team: number, loc: number): number
  _OCG_DuelQuery(duel: number, lengthPtr: number, infoPtr: number): number
  _OCG_DuelQueryLocation(duel: number, lengthPtr: number, infoPtr: number): number
  _OCG_DuelQueryField(duel: number, lengthPtr: number): number

  // -------------------------------------------------------------------------
  // Emscripten addFunction / removeFunction
  // Used to register JS callbacks as C function pointers.
  // -------------------------------------------------------------------------
  /**
   * Register a JS function as a C function pointer.
   * @param func - The JS function to register
   * @param sig  - Emscripten signature string, e.g. 'vii', 'viii', 'iii'
   *               'v'=void, 'i'=int/ptr, 'j'=i64 (BigInt), 'f'=float, 'd'=double
   * @returns integer function table index (use as C function pointer)
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  addFunction(func: (...args: any[]) => any, sig: string): number
  /** Remove a previously registered function table entry. */
  removeFunction(funcPtr: number): void

  // -------------------------------------------------------------------------
  // String helpers
  // -------------------------------------------------------------------------
  /** Read a null-terminated UTF-8 string from WASM memory. */
  UTF8ToString(ptr: number, maxBytesToRead?: number): string
  /** Write a JS string to WASM memory (caller must allocate). */
  stringToUTF8(str: string, outPtr: number, maxBytesToWrite: number): void
  /** Number of bytes needed to encode a JS string as UTF-8 (not including null). */
  lengthBytesUTF8(str: string): number
}

/**
 * Load and initialize the YGOCore WASM module.
 *
 * The Emscripten glue JS (`ocgcore.js`) must be loaded first — either via a
 * `<script>` tag in the browser or via `import()`/`require()` in Node.  This
 * function wraps the initialization handshake so callers get a fully-ready
 * module without dealing with `onRuntimeInitialized`.
 *
 * @param wasmUrl     - Optional URL/path to `ocgcore.wasm`.  When provided,
 *                      overrides Emscripten's default locateFile resolution.
 * @param locateFile  - Optional custom `locateFile` callback forwarded to
 *                      the Emscripten module factory (takes precedence over
 *                      the simple `wasmUrl` shortcut).
 * @returns Fully initialized `OcgCoreModule`.
 */
export async function loadOcgCore(
  wasmUrl?: string,
  locateFile?: (path: string, scriptDir: string) => string,
): Promise<OcgCoreModule> {
  // Determine the module factory.  In a browser build the Emscripten glue is
  // typically injected as a global; in a bundler environment it can be imported
  // as a side-effect module.  We accept either form.
  //
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const globalAny = globalThis as any

  // The Emscripten factory may be registered under several names depending on
  // how the build was configured (MODULE_NAME in CMakeLists).  We try the most
  // common ones.
  const factory: ((opts: Record<string, unknown>) => Promise<OcgCoreModule>) | undefined =
    globalAny['OcgCore'] ?? globalAny['Module'] ?? undefined

  if (typeof factory !== 'function') {
    throw new Error(
      'YGOCore WASM factory not found. ' +
      'Load the Emscripten glue script (ocgcore.js) before calling loadOcgCore().',
    )
  }

  // Build the `locateFile` resolver: explicit callback > wasmUrl shortcut >
  // Emscripten's default (keep the path as-is).
  const resolvedLocateFile =
    locateFile ??
    (wasmUrl
      ? (path: string) => (path.endsWith('.wasm') ? wasmUrl : path)
      : undefined)

  const moduleConfig: Record<string, unknown> = {}
  if (resolvedLocateFile) {
    moduleConfig['locateFile'] = resolvedLocateFile
  }

  // The modern Emscripten (>= 3.x) factory returns a Promise that resolves
  // once `onRuntimeInitialized` has fired.
  const mod = await factory(moduleConfig)
  return mod as OcgCoreModule
}
