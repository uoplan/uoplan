//! The C binding, for browsers (as WASM) and the iOS app. JSON in, JSON out.

use crate::Planner;
use std::ffi::{c_char, c_void, CStr};
use std::{ptr, slice};

/// Makes an empty planner. Release it with [`uoplan_engine_free`].
#[no_mangle]
pub extern "C" fn uoplan_engine_new() -> *mut c_void {
    Box::into_raw(Box::<Planner>::default()).cast()
}

/// Makes a buffer for a request. Browsers can only write into our memory.
/// Release it with [`uoplan_engine_free_buf`].
#[no_mangle]
pub extern "C" fn uoplan_engine_buf(len: usize) -> *mut u8 {
    Box::into_raw(vec![0u8; len].into_boxed_slice()).cast()
}

/// See [`crate::call`]. Returns a buffer to release with
/// [`uoplan_engine_free_buf`]. On an error it returns the message, and `ok` is 0.
///
/// # Safety
/// `handle` must come from [`uoplan_engine_new`], `method` must be a
/// NUL-terminated string, `request` must be readable for `len` bytes, and
/// `out_len` and `ok` must be writable. Calls on one handle must not overlap.
#[no_mangle]
pub unsafe extern "C" fn uoplan_engine_call(
    handle: *mut c_void,
    method: *const c_char,
    request: *const u8,
    len: usize,
    out_len: *mut usize,
    ok: *mut u32,
) -> *mut u8 {
    let planner = &mut *handle.cast::<Planner>();
    let answer = match CStr::from_ptr(method).to_str() {
        Ok(method) => crate::call(planner, method, slice::from_raw_parts(request, len)),
        Err(error) => Err(error.to_string()),
    };
    *ok = u32::from(answer.is_ok());
    let bytes = answer.unwrap_or_else(String::into_bytes).into_boxed_slice();
    *out_len = bytes.len();
    Box::into_raw(bytes).cast()
}

/// Releases a buffer from [`uoplan_engine_call`].
///
/// # Safety
/// `buffer` and `len` must be exactly what one call returned, released once.
#[no_mangle]
pub unsafe extern "C" fn uoplan_engine_free_buf(buffer: *mut u8, len: usize) {
    if !buffer.is_null() {
        drop(Box::from_raw(ptr::slice_from_raw_parts_mut(buffer, len)));
    }
}

/// Releases a planner.
///
/// # Safety
/// `handle` must come from [`uoplan_engine_new`] and be released once.
#[no_mangle]
pub unsafe extern "C" fn uoplan_engine_free(handle: *mut c_void) {
    if !handle.is_null() {
        drop(Box::from_raw(handle.cast::<Planner>()));
    }
}
