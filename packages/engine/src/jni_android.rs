//! The Android binding: `external fun`s of `UoplanEngineModule.kt`.

use crate::Planner;
use jni::objects::{JByteArray, JClass, JString};
use jni::sys::{jbyteArray, jlong};
use jni::JNIEnv;

#[no_mangle]
pub extern "system" fn Java_party_uoplan_engine_UoplanEngineModule_nativeNew(
    _env: JNIEnv,
    _class: JClass,
) -> jlong {
    Box::into_raw(Box::<Planner>::default()) as jlong
}

/// See [`crate::call`]. Null on an error.
#[no_mangle]
pub extern "system" fn Java_party_uoplan_engine_UoplanEngineModule_nativeCall<'a>(
    mut env: JNIEnv<'a>,
    _class: JClass<'a>,
    handle: jlong,
    method: JString<'a>,
    request: JByteArray<'a>,
) -> jbyteArray {
    let null = std::ptr::null_mut();
    if handle == 0 {
        return null;
    }
    // SAFETY: the handle comes from `nativeNew`, and the Kotlin side holds a lock.
    let planner = unsafe { &mut *(handle as *mut Planner) };
    let (Ok(method), Ok(request)) = (env.get_string(&method), env.convert_byte_array(&request))
    else {
        return null;
    };
    let method: String = method.into();
    crate::call(planner, &method, &request)
        .ok()
        .and_then(|bytes| env.byte_array_from_slice(&bytes).ok())
        .map_or(null, |array| array.into_raw())
}

#[no_mangle]
pub extern "system" fn Java_party_uoplan_engine_UoplanEngineModule_nativeFree(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
) {
    if handle != 0 {
        // SAFETY: the handle comes from `nativeNew` and is freed once.
        drop(unsafe { Box::from_raw(handle as *mut Planner) });
    }
}
