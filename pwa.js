// Hatchoria PWA registration
if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
        navigator.serviceWorker.register("./sw.js", { scope: "./" })
            .then(() => console.log("Hatchoria PWA ready"))
            .catch((error) => console.warn("PWA registration failed", error));
    });
}
