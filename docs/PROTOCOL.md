# Titan Protocol v1

All integers are signed, big-endian, unless described otherwise. This is not Kafka wire protocol.

Frame: `length:i32 | version:i16 | operation:u8 | correlation:i32 | payload`. Length excludes its own four bytes, includes the seven-byte header, and must be 7..1,048,576. Version must be 1. Malformed envelopes close the connection. Requests on a connection are sequential. Responses echo operation and correlation. Client ID is not yet present.

Strings: unsigned 16-bit UTF-8 byte length followed by bytes (writer limits to 32,767). Bytes: signed 32-bit length, then bytes; -1 means null. Requests must consume their payload exactly.

Every response payload starts with `status:i16`: 0 success, 1 invalid request, 2 storage failure. Failure payload then contains a string message.

| Operation | ID | Request payload | Successful response after status |
|---|---|---|---|
| API_VERSIONS | 0 | empty | highest version:i16 |
| CREATE_TOPIC | 1 | topic:string, partitions:i32 | empty |
| PRODUCE | 2 | topic:string, partition:i32, key:bytes, value:bytes | offset:i64 |
| FETCH | 3 | topic:string, partition:i32, offset:i64, limit:i32 | endOffset:i64, count:i32, records |
| LIST_TOPICS | 4 | empty | count:i32, repeated (topic:string, partitions:i32) |

Fetch record: `offset:i64 | timestampMillis:i64 | key:bytes | value:bytes`. End offset is exclusive. Limit is 1..10,000; response size is bounded by the frame limit. Fetch offsets are inclusive. A fetch can return fewer records than requested. Unknown operations return status 1; unsupported versions close the connection. There are no automatic client retries.
