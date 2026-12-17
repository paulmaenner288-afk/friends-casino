# Lokaler Test-Server: liefert die App aus und spielt die Ranglisten-API des Workers nach.
# Aufruf: /usr/bin/ruby server/dev-server.rb <ordner-der-app> [port]
# Daten landen in <ordner-der-app>/../casino-dev-db.json

require 'webrick'
require 'json'
require 'digest'

ROOT = File.expand_path(ARGV[0] || Dir.pwd)
PORT = (ARGV[1] || 8770).to_i
DB_FILE = File.join(File.dirname(ROOT), 'casino-dev-db.json')
DB = File.exist?(DB_FILE) ? JSON.parse(File.read(DB_FILE)) : {}
LOCK = Mutex.new

def persist
  File.write(DB_FILE, JSON.pretty_generate(DB))
end

class Api < WEBrick::HTTPServlet::AbstractServlet
  def cors(res)
    res['Access-Control-Allow-Origin'] = '*'
    res['Access-Control-Allow-Methods'] = 'GET, PUT, OPTIONS'
    res['Access-Control-Allow-Headers'] = 'Content-Type, X-Token'
    res['Cache-Control'] = 'no-store'
  end

  def json(res, status, obj)
    cors(res)
    res.status = status
    res['Content-Type'] = 'application/json; charset=utf-8'
    res.body = JSON.generate(obj)
  end

  def do_OPTIONS(_req, res)
    cors(res)
    res.status = 204
  end

  def do_GET(req, res)
    path = req.path
    if path == '/api/board'
      list = LOCK.synchronize { DB.values.map { |p| { id: p['id'], name: p['name'], chips: p['chips'], info: p['info'], updated: p['updated'] } } }
      list.sort_by! { |p| -p[:chips] }
      return json(res, 200, { players: list.first(200), now: (Time.now.to_f * 1000).to_i })
    end
    if (m = %r{\A/api/player/([a-z0-9]{8,40})\z}.match(path))
      p = DB[m[1]]
      return json(res, 404, { error: 'unknown' }) unless p
      return json(res, 403, { error: 'token' }) unless p['token'] == Digest::SHA256.hexdigest(req['X-Token'].to_s)
      return json(res, 200, { name: p['name'], save: p['save'] })
    end
    return json(res, 200, { ok: true }) if path == '/api/ping'
    json(res, 404, { error: 'not found' })
  end

  def do_PUT(req, res)
    m = %r{\A/api/player/([a-z0-9]{8,40})\z}.match(req.path)
    return json(res, 404, { error: 'not found' }) unless m
    id = m[1]
    body = JSON.parse(req.body || '{}') rescue {}
    name = body['name'].to_s.strip
    chips = body['chips']
    return json(res, 400, { error: 'name' }) unless name.length.between?(2, 16)
    return json(res, 400, { error: 'chips' }) unless chips.is_a?(Integer) && chips >= 0
    hash = Digest::SHA256.hexdigest(req['X-Token'].to_s)
    LOCK.synchronize do
      existing = DB[id]
      return json(res, 403, { error: 'token' }) if existing && existing['token'] != hash
      taken = DB.values.find { |p| p['id'] != id && p['name'].downcase == name.downcase }
      return json(res, 409, { error: 'name-taken' }) if taken
      now = (Time.now.to_f * 1000).to_i
      DB[id] = { 'id' => id, 'token' => hash, 'name' => name, 'chips' => chips, 'info' => body['info'] || {},
                 'save' => body['save'] || {}, 'created' => existing ? existing['created'] : now, 'updated' => now }
      persist
    end
    json(res, 200, { ok: true })
  end
end

server = WEBrick::HTTPServer.new(Port: PORT, BindAddress: '127.0.0.1', DocumentRoot: ROOT,
                                 AccessLog: [], Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN))
server.config[:MimeTypes]['webmanifest'] = 'application/manifest+json'
server.config[:MimeTypes]['js'] = 'text/javascript'
server.mount('/api', Api)
trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }
$stderr.puts "Friends Casino läuft auf http://localhost:#{PORT}"
server.start
