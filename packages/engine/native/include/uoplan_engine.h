/* The timetable engine for the iOS app; see src/ffi.rs. JSON in, JSON out. */
#ifndef UOPLAN_ENGINE_H
#define UOPLAN_ENGINE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* Makes a planner. Release it with uoplan_engine_free. */
void *uoplan_engine_new(void);

/*
 * Asks `method` ("load", "arrange", "swaps", "additions") about `request`.
 * Returns the answer, or an error message with *ok = 0. Release the result with
 * uoplan_engine_free_buf. Calls on one planner must not overlap.
 */
uint8_t *uoplan_engine_call(void *handle, const char *method, const uint8_t *request,
                            size_t len, size_t *out_len, uint32_t *ok);

void uoplan_engine_free_buf(uint8_t *buffer, size_t len);
void uoplan_engine_free(void *handle);

#ifdef __cplusplus
}
#endif

#endif /* UOPLAN_ENGINE_H */
