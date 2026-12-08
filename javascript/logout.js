function DoLogout(is_admin) {
	$.ajax({
		type: 'GET',
		url: './logout.cgi?admin=' + (is_admin ? 1 : 0),
		success: function(response) {
			if (response.redirect && response.login_url) {
				window.location.href = response.login_url;
			}
		}
    });
}