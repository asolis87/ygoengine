# YGOCore Binary Message Protocol

## Overview
The YGOCore engine communicates via a binary message protocol.
Messages are emitted by `OCG_DuelGetMessage()` and responses
are sent via `OCG_DuelSetResponse()`.

## Message Format
Each message in the buffer starts with a `uint8` type byte,
followed by type-specific payload data. All multi-byte values
are **little-endian**.

```
[uint8 msg_type] [payload...]
```

## Message Reference
See `@ygoengine/protocol` package for TypeScript types.
Full binary format documentation will be added as messages
are implemented.

## Reference Sources
- `ocgapi_constants.h` — message type defines
- `DyXel/ygopen` — typed codec headers (best protocol reference)
- `edo9300/ygopro-core/field.cpp` — message emission code

## Status
📝 IN PROGRESS — updated as protocol parser is implemented
