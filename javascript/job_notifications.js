//get the path of the worker script
const workerPath = document.currentScript.src.replace(/(.*)\/.*/i, '$1/job_notifications_worker.js');
const notificationsPath = window.location.pathname.replace(/(.*)\/.*/i, '$1/get_notifications.cgi');
const logoPath = document.currentScript.src.replace(/(.*)\/.*/i, '$1/../images/webmo_logo.png');
const username = document.cookie.match(/(?:^|[^_])username\.\d+=(\S+)(?:;|$)/)[1];
const shouldShowNotifications = document.cookie.match(/notifications\.\d+=(\S*)(?:;|$)/)[1] != 'none';
const shouldShowDesktopNotifications = document.cookie.match(/notifications\.\d+=(\S*)(?:;|$)/)[1] == 'background';

//start the SharedWorker (falling back to a WebWorker)
const isSharedWorker = (typeof(SharedWorker) !== "undefined");
const initialization_params = {
		action: 'initialize',
		url : notificationsPath,
		username: username,
		isSharedWorker: isSharedWorker,
		isApp: iOS || android,
		visibility: document.visibilityState,
		pollCount: sessionStorage.getItem("notifications.pollCount") ?? 0, //transient
		timestamp: sessionStorage.getItem("notifications.timestamp") ?? 0 //transient
		};

function postMessageToWorker(msg) {
	if (isSharedWorker)
		worker.port.postMessage(msg);
	else
		worker.postMessage(msg);
}

function refreshNotifications() {
	postMessageToWorker({action: 'refresh'});
}

function processNotification(e) {
	let msg = e.data;
	switch (msg.action) {
		case "job_complete":
			//post notification for completed job
			const style = msg.jobStatus == "complete" ? "success" : "error";
			//handle in browser notification
			if (shouldShowNotifications)
				$.notify(`Job  <a href="view_job.cgi?jobNumber=${msg.jobNumber}">${msg.jobNumber}</a> ${msg.jobStatus}`, style);
			//handle desktop notification -- only show if not in foreground
			if (shouldShowDesktopNotifications && canShowDesktopNotications) {
				//do nothing if a window is in the foreground; also
				//only one window should trigger the notification -- use the first one
				if (!msg.foreground && msg.portIndex == 0) {
					const text = `Job ${msg.jobNumber} ${msg.jobStatus}`;
					const notification = new Notification("Job finished", { body: text, icon: logoPath });
					notification.onclick = (event) => {
						window.open(`view_job.cgi?jobNumber=${msg.jobNumber}`);
					};
				}
			}
			break;
		case "save_state":
			//save SharedWorker state to local storage
			sessionStorage.setItem("notifications.pollCount", msg.pollCount); //transient
			sessionStorage.setItem("notifications.timestamp", msg.timestamp); //transient
			break;
	}
	//forward event to window as well, for potential additional processing
	window.postMessage(msg);
}

let worker;
if (isSharedWorker) {
	//SharedWorker is supported -- use it
	worker = new SharedWorker(workerPath);
	worker.port.onmessage = processNotification;
} else {
	//Fall back to a normal worker
	worker = new Worker(workerPath);
	worker.onmessage = processNotification;
}
postMessageToWorker(initialization_params);

//ensure that the latest timestime is written to local storage
//even if a polling event has not come by in a while
addEventListener("beforeunload", (event) => {
	postMessageToWorker({action: "disconnect"});
	sessionStorage.setItem("notifications.timestamp", Date.now());
});

//also track visibility state
addEventListener("visibilitychange", (event) => {
	postMessageToWorker({action: "visibility_change", visibility: document.visibilityState});
});

//For Android: WebView initial visibility state (when first loaded) is wrong, thus use
//special handling for the first load to correct this problem
if (android) {
	addEventListener('load', (event) => {
		const firstLoad = !document.cookie.includes("androidWebViewFix");
		if (firstLoad) {
			postMessageToWorker({action: "visibility_change", visibility: "hidden"});
			document.cookie = "androidWebViewFix=applied";
		}
	});
}

//setup desktop notifications
let canShowDesktopNotications = false;
//check for browser support
if (shouldShowDesktopNotifications && "Notification" in window) {
	if (Notification.permission !== "granted")
		canShowDesktopNotications = true;
	if (Notification.permission !== "denied")
		Notification.requestPermission().then((permission) => canShowDesktopNotications = (permission == "granted"));
}
