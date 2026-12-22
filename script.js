const speedElement = document.getElementById("speed");
const modeElement = document.getElementById("mode");
const progressElement = document.getElementById("progress");
const button = document.getElementById("startBtn");

const DOWNLOAD_SIZE = 10 * 1024 * 1024;
const UPLOAD_SIZE = 5 * 1024 * 1024;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);

    return sorted.length % 2
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2;
}

function formatSpeed(value) {
    return value.toFixed(2);
}

async function measurePing() {
    const results = [];

    for (let i = 0; i < 10; i++) {
        const start = performance.now();

        const response = await fetch(
            "https://speed.cloudflare.com/__down?bytes=0&cache=" +
            Date.now() + Math.random(),
            { cache: "no-store" }
        );

        if (!response.ok) throw new Error("Ping error");

        await response.arrayBuffer();

        results.push(performance.now() - start);

        progressElement.textContent =
            `Измерение Ping: ${i + 1}/10`;

        await sleep(100);
    }

    return Math.round(median(results));
}

async function measureDownload() {
    const results = [];

    for (let i = 0; i < 3; i++) {
        const start = performance.now();

        const response = await fetch(
            "https://speed.cloudflare.com/__down?bytes=" +
            DOWNLOAD_SIZE + "&cache=" + Date.now(),
            { cache: "no-store" }
        );

        if (!response.ok) throw new Error("Download error");

        const reader = response.body.getReader();
        let received = 0;

        while (true) {
            const { done, value } = await reader.read();

            if (done) break;

            received += value.length;
        }

        const seconds = (performance.now() - start) / 1000;

        if (seconds > 0) {
            results.push(received * 8 / seconds / 1000000);
        }

        progressElement.textContent =
            `Download: ${i + 1}/3`;
    }

    if (!results.length) throw new Error("Download failed");

    return median(results);
}

async function measureUpload() {
    const results = [];

    for (let i = 0; i < 3; i++) {
        const data = new Uint8Array(UPLOAD_SIZE);

        for (let offset = 0; offset < data.length; offset += 65536) {
            const chunk = crypto.getRandomValues(
                new Uint8Array(
                    Math.min(65536, data.length - offset)
                )
            );

            data.set(chunk, offset);
        }

        const start = performance.now();

        const response = await fetch(
            "https://speed.cloudflare.com/__up",
            {
                method: "POST",
                body: data,
                cache: "no-store"
            }
        );

        if (!response.ok) throw new Error("Upload error");

        await response.arrayBuffer();

        const seconds = (performance.now() - start) / 1000;

        if (seconds > 0) {
            results.push(UPLOAD_SIZE * 8 / seconds / 1000000);
        }

        progressElement.textContent =
            `Upload: ${i + 1}/3`;
    }

    if (!results.length) throw new Error("Upload failed");

    return median(results);
}

function animateSpeed(value) {
    return new Promise(resolve => {
        const duration = 1200;
        const start = performance.now();

        function frame(now) {
            const progress = Math.min(
                (now - start) / duration, 1
            );

            speedElement.textContent =
                Math.round(value * progress);

            if (progress < 1) {
                requestAnimationFrame(frame);
            } else {
                resolve();
            }
        }

        requestAnimationFrame(frame);
    });
}

async function startTest() {
    button.disabled = true;

    speedElement.textContent = "0";

    document.getElementById("download").textContent= "—";
    document.getElementById("upload").textContent = "—";
    document.getElementById("ping").textContent = "—";

    try {
        modeElement.textContent = "PING";
        progressElement.textContent = "Проверяем задержку...";

        const ping = await measurePing();

        document.getElementById("ping").textContent = ping;

        modeElement.textContent = "DOWNLOAD";
        progressElement.textContent = "Проверяем загрузку...";

        const download = await measureDownload();

        document.getElementById("download").textContent =
            formatSpeed(download);

        await animateSpeed(download);

        modeElement.textContent = "UPLOAD";
        progressElement.textContent = "Проверяем отправку...";

        const upload = await measureUpload();

        document.getElementById("upload").textContent =
            formatSpeed(upload);

        modeElement.textContent = "ГОТОВО";
        progressElement.textContent =
            "Проверка соединения завершена!";

    } catch (error) {
        console.error(error);

        modeElement.textContent = "ОШИБКА";
        progressElement.textContent =
            "Ошибка измерения. Проверь подключение и повтори тест.";

    } finally {
        button.disabled = false;
    }
}


