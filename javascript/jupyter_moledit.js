function _set_moledit_geometry(geometryJSON) {
	document.moledit.setGeometry(geometryJSON);
	document.moledit.setModelToBuilder();
}

function _set_moledit_dipole_moment(value) {
	document.moledit.setDipoleMoment(value);
}


function _set_moledit_partial_charge(value) {
	document.moledit.setPartialCharge(value);
}

function _set_moledit_vibrational_mode(value, mode, freq, scale) {
	document.moledit.setVibrationalMode(value, mode, freq, scale);
}

function _set_moledit_wavefunction(job_number, wavefunction_type, mo_index, callback_port, transparent_background) {
	document.moledit.setWavefunctionWithCallback(
		job_number,
		wavefunction_type,
		mo_index,
		true, 
		function() {_display_moledit_screenshot(callback_port, transparent_background)});
}

function _set_datagrapher_ir_spectrum(value, peak_width) {
	document.datagrapher.setIRSpectrum(value, peak_width);
}

function _set_datagrapher_raman_spectrum(value, peak_width) {
	document.datagrapher.setRamanSpectrum(value, peak_width);
}

function _set_datagrapher_vcd_spectrum(value, peak_width) {
	document.datagrapher.setVCDSpectrum(value, peak_width);
}

function _set_datagrapher_uvvis_spectrum(value, units, peak_width) {
	document.datagrapher.setUVVisSpectrum(value, units, peak_width);
}

function _set_datagrapher_nmr_spectrum(value, atom_type, peak_width, relative_spectrum) {
	document.datagrapher.setNMRSpectrum(value, atom_type, peak_width, relative_spectrum);
}

function _set_datagrapher_h1nmr_spectrum(value, peak_width, proton_coupling, nmr_field, relative_spectrum) {
	const coupled_spectrum = document.moledit.getH1NMRSpectrum(value, nmr_field, proton_coupling);
	document.datagrapher.setNMRSpectrum(coupled_spectrum, "H", peak_width, relative_spectrum);
}

function _set_x_range(min, max) {
	document.datagrapher.setXRange(min,max);
}

function _set_y_range(min, max) {
	document.datagrapher.setYRange(min,max);
}

function _display_moledit_screenshot(callback_port, transparent_background) {
	const imageURI=document.moledit.getScreenshotAsURI(transparent_background);
	_display_uri(imageURI, callback_port);	
}

function _display_datagrapher_screenshot(callback_port) {
	const imageURI=document.datagrapher.getScreenshotAsURI();
	_display_uri(imageURI, callback_port);
}

function _display_uri(imageURI, callback_port) {
	_clear_lock();
	
	var response = {
		status: "success",
		imageURI: imageURI
	};
	
	//assume that if not localhost a jupyter-server-proxy is required
	const is_proxy_required = (location.hostname != "localhost" && location.hostname != "127.0.0.1"); 
	const callback_protocol = (location.protocol == 'https:' ? 'wss' : 'ws');
	
	var callback_url;
	if (is_proxy_required) {
		callback_url = location.href;
		callback_url = callback_url.replace(/http[s]/, callback_protocol).replace(/\/lab.*|\/notebooks.*/, `/proxy/${callback_port}`);
	} else
		callback_url = `${callback_protocol}://localhost:${callback_port}`;

	var socket = new WebSocket(callback_url);
	socket.addEventListener("open", (event) => {
		socket.send(JSON.stringify(response));
		socket.close();
		});
	socket.addEventListener("error", (event) => {
		alert('Cannot connect to Jupyter notebook; Jupyter proxy server may be required');
		socket.close();
		});
}

function _set_moledit_size(width,height) {
	const moledit_panel = document.getElementById('moledit-panel');
	moledit_panel.style.width=`${width}px`;
	moledit_panel.style.height=`${height}px`;
	//handle factor of two difference in resolution
	const datagrapher_panel = document.getElementById('datagrapher-panel');
	datagrapher_panel.style.width=`${width/2}px`;
	datagrapher_panel.style.height=`${height/2}px`;
}

function _set_moledit_background(r,g,b) {
	document.moledit.setBackgroundColor(r,g,b);
}

function _rotate_moledit_view(rx,ry,rz) {
	document.moledit.rotateView(rx,ry,rz);
}
