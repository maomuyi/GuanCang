"""Offline regression checks for the Mac preview. No real sockets, accounts or browser."""
import importlib.util
import io
import json
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

spec = importlib.util.spec_from_file_location('globe', Path(__file__).with_name('serve-globe.py'))
globe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(globe)


class LocalGlobeTests(unittest.TestCase):
    def setUp(self):
        network = patch.object(globe.http.client, 'HTTPSConnection')
        self.https = network.start()
        self.addCleanup(network.stop)
        self.conn = self.https.return_value
        self.viewer = object.__new__(globe.Viewer)
        self.viewer.server = SimpleNamespace(server_port=globe.MAP, route='/test/',
                                             credential='fixture', page=b'page')
        self.viewer.client_address = (globe.ADDRESS, 1)
        self.viewer.reply = Mock()

    def request(self, path='/test/loader-zh-CN.js', **overrides):
        self.viewer.path = path
        self.viewer.headers = {'Host': '127.0.0.1:18737', 'Referer': globe.MAP_ORIGIN + '/',
                               'Sec-Fetch-Dest': 'script', 'Sec-Fetch-Site': 'same-origin', **overrides}
        self.viewer.do_GET()
        return self.viewer.reply.call_args.kwargs

    def test_only_valid_loaders_consume_admission(self):
        self.request('/test/map', **{'Referer': globe.APP_ORIGIN + '/', 'Sec-Fetch-Dest': 'iframe'})
        for header in ('Host', 'Referer', 'Sec-Fetch-Dest', 'Sec-Fetch-Site'):
            self.assertEqual(self.request(**{header: 'bad'}), {'status': 403})
        self.assertEqual(self.request('/test/loader-unknown.js'), {'status': 404})
        self.https.assert_not_called()
        self.conn.getresponse.return_value.status = 204
        for count, lang in enumerate(('zh-CN', 'en'), 1):
            reply = self.request('/test/loader-' + lang + '.js')
            self.assertEqual(reply['status'], 302)
            self.assertTrue(reply['Location'].startswith('https://maps.googleapis.com/maps/api/js?'))
            self.assertIn('language=' + lang, reply['Location'])
            self.https.assert_called_with('enjoy-food-atlas.maomuyi.chatgpt.site', timeout=8)
            self.conn.request.assert_called_with('POST', '/atlas-admission', body=b'',
                                                 headers={'X-Enjoy-Client': 'mac'})
            self.assertEqual(self.conn.request.call_count, count)

    def test_fail_closed_without_redirect_or_retry(self):
        for status in (429, 200, 302, 307, 401, 500, 503):
            self.conn.getresponse.return_value.status = status
            self.assertEqual(self.request(), {'status': 429 if status == 429 else 503})
        for error in (TimeoutError(), globe.http.client.HTTPException()):
            self.conn.getresponse.side_effect = error
            self.assertEqual(self.request(), {'status': 503})
        self.assertEqual(self.conn.request.call_count, 9)
        self.assertEqual(self.conn.close.call_count, 9)

    @patch.object(globe.shutil, 'which', return_value='fixture')
    @patch.object(globe.subprocess, 'run', return_value=SimpleNamespace(returncode=0, stdout=b'test'))
    def test_local_safeguards(self, *_):
        rules = {'browserKeyRestrictions': {'allowedReferrers': [globe.MAP_ORIGIN + '/*']},
                 'apiTargets': [{'service': globe.SERVICE}]}
        limit = {'unit': '1/d/{project}', 'quotaBuckets': [{'effectiveLimit': 40}]}
        key = 'AIza' + 'x' * 35

        def responses():
            self.conn.getresponse.side_effect = [
                Mock(status=200, read=Mock(return_value=json.dumps(data).encode()))
                for data in (limit, {'restrictions': rules}, {'keyString': key})]
            return globe.configuration('test-project')

        self.assertEqual(responses(), key)
        self.assertEqual(self.conn.request.call_count, 3)
        self.assertIn('%2Fbillable_default/', self.conn.request.call_args_list[0].args[1])
        for target, field, invalid in ((limit, 'quotaBuckets', [{'effectiveLimit': 41}]),
                                       (rules, 'browserKeyRestrictions', {'allowedReferrers': ['*']}),
                                       (rules, 'apiTargets', [])):
            with patch.dict(target, {field: invalid}), self.assertRaises(ValueError):
                responses()

    @patch.object(globe.sys, 'argv', ['preview', 'test.html', '--project', 'test-project', '--open'])
    @patch.object(globe.sys, 'stderr', io.StringIO())
    @patch.object(globe.http.client, 'HTTPConnection')
    @patch.object(globe, 'serve')
    @patch.object(globe.webbrowser, 'open')
    def test_reopen_skips_the_ungated_legacy_server(self, launch, serve, http):
        read = http.return_value.getresponse.return_value.read
        read.return_value = b'ENJOY.3D.1'
        self.assertEqual(globe.main(), 1)
        launch.assert_not_called()
        self.viewer.server.server_port = globe.REVIEW
        self.request('/health', Host='127.0.0.1:18736')
        read.return_value = self.viewer.reply.call_args.args[0]
        self.assertNotEqual(globe.HEALTH, b'ENJOY.3D.1')
        self.assertEqual(globe.main(), 0)
        launch.assert_called_once_with(globe.APP_ORIGIN + '/')
        serve.assert_not_called()
        self.https.assert_not_called()


if __name__ == '__main__':
    unittest.main()
