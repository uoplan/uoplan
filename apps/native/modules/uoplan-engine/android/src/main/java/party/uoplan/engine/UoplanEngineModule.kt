package party.uoplan.engine

import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.sharedobjects.SharedObject

/** The Rust timetable engine (`packages/engine`), loaded from `libuoplan_engine.so`. */
class UoplanEngineModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("UoplanEngine")

    Class("NativeEngine", NativeEngine::class) {
      Constructor { NativeEngine() }

      Function("call") { engine: NativeEngine, method: String, request: String ->
        engine.call(method, request)
      }
    }
  }

  /** `packages/engine/src/jni_android.rs` implements these, by these exact names. */
  companion object {
    init {
      System.loadLibrary("uoplan_engine")
    }

    @JvmStatic external fun nativeNew(): Long

    /** Null on an error. */
    @JvmStatic external fun nativeCall(handle: Long, method: String, request: ByteArray): ByteArray?

    @JvmStatic external fun nativeFree(handle: Long)
  }
}

internal class EngineException(method: String) : CodedException("engine: $method failed")

/** One planner. JavaScript owns it, so it is released with its JavaScript object. */
class NativeEngine : SharedObject() {
  private var handle = UoplanEngineModule.nativeNew()

  /** Calls on one planner must not overlap. */
  @Synchronized
  fun call(method: String, request: String): String {
    val answer = UoplanEngineModule.nativeCall(handle, method, request.toByteArray())
      ?: throw EngineException(method)
    return String(answer)
  }

  @Synchronized
  override fun sharedObjectDidRelease() {
    UoplanEngineModule.nativeFree(handle)
    handle = 0
  }
}
