declare module "*.wasm" {
  const asset: number;
  export default asset;
}
declare module "*.ttf" {
  const asset: number;
  export default asset;
}
/** Only in files of the website that the app has its own version of. */
declare module "*?url" {
  const address: string;
  export default address;
}
