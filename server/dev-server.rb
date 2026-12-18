# Lokaler Test-Server: liefert die App aus und spielt die Ranglisten-API des Workers nach.
# Aufruf: /usr/bin/ruby server/dev-server.rb <ordner-der-app> [port]
# Daten landen in <ordner-der-app>/../casino-dev-db.json

require 'webrick'
require 'json'
require 'digest'
require 'securerandom'
require 'openssl'

ROOT = File.expand_path(ARGV[0] || Dir.pwd)
PORT = (ARGV[1] || 8770).to_i
DB_FILE = File.join(File.dirname(ROOT), 'casino-dev-db.json')
DB = File.exist?(DB_FILE) ? JSON.parse(File.read(DB_FILE)) : {}
DUELS_FILE = File.join(File.dirname(ROOT), 'casino-dev-duels.json')
DUELS = File.exist?(DUELS_FILE) ? JSON.parse(File.read(DUELS_FILE)) : {}
LOCK = Mutex.new
ID_RE = /\A[a-z0-9]{8,40}\z/
MACHINES = %w[fortune pirates gems neon].freeze
DUEL_BETS = [10, 50, 100, 500, 1000].freeze
DUEL_EXPIRE = 7 * 86_400_000
ADMIN_FILE = File.join(File.dirname(ROOT), 'casino-dev-admin.json')

def admin_row
  File.exist?(ADMIN_FILE) ? JSON.parse(File.read(ADMIN_FILE)) : nil
end

def pbkdf2(password, salt_hex)
  OpenSSL::PKCS5.pbkdf2_hmac(password, [salt_hex].pack('H*'), 100_000, 32, 'sha256').unpack1('H*')
end

def persist
  File.write(DB_FILE, JSON.pretty_generate(DB))
end

def persist_duels
  File.write(DUELS_FILE, JSON.pretty_generate(DUELS))
end

def now_ms
  (Time.now.to_f * 1000).to_i
end

class Api < WEBrick::HTTPServlet::AbstractServlet
  def cors(res)
    res['Access-Control-Allow-Origin'] = '*'
    res['Access-Control-Allow-Methods'] = 'GET, PUT, POST, OPTIONS'
    res['Access-Control-Allow-Headers'] = 'Content-Type, X-Token, X-Player'
    res['Cache-Control'] = 'no-store'
  end

  def json(res, status, obj)
    cors(res)
    res.status = status
    res['Content-Type'] = 'application/json; charset=utf-8'
    res.body = JSON.generate(obj)
  end

  def public_row(p)
    { id: p['id'], name: p['name'], chips: p['chips'], info: p['info'], updated: p['updated'] }
  end

  def auth(req)
    id = req['X-Player'].to_s
    p = DB[id]
    return nil unless ID_RE.match?(id) && p && p['token'] == Digest::SHA256.hexdigest(req['X-Token'].to_s)
    p
  end

  def body_of(req)
    b = JSON.parse(req.body || '{}') rescue nil
    b.is_a?(Hash) ? b : nil
  end

  def valid_score(v, bet, spins)
    v.is_a?(Integer) && v >= 0 && v <= bet * spins * 5000
  end

  def duel_view(d, me)
    t = now_ms
    status = d['status'] == 'open' && t - d['created'] > DUEL_EXPIRE ? 'expired' : d['status']
    hide = d['b'] == me && d['status'] == 'open'
    { id: d['id'], from: d['a'], fromName: DB.dig(d['a'], 'name') || '?', to: d['b'], toName: DB.dig(d['b'], 'name') || '?',
      machine: d['machine'], bet: d['bet'], spins: d['spins'], status: status,
      fromScore: hide ? nil : d['a_score'], toScore: d['b_score'], created: d['created'], updated: d['updated'] }
  end

  def duels_route(req, res)
    me = auth(req)
    return json(res, 403, { error: 'token' }) unless me
    path = req.path
    if path == '/api/duels' && req.request_method == 'GET'
      since = now_ms - 14 * 86_400_000
      list = LOCK.synchronize { DUELS.values.select { |d| (d['a'] == me['id'] || d['b'] == me['id']) && d['created'] > since } }
      list = list.sort_by { |d| -d['created'] }.first(40)
      return json(res, 200, { duels: list.map { |d| duel_view(d, me['id']) }, now: now_ms })
    end
    if path == '/api/duel' && req.request_method == 'POST'
      b = body_of(req)
      return json(res, 400, { error: 'body' }) unless b
      to = b['to'].to_s
      return json(res, 400, { error: 'to' }) if !ID_RE.match?(to) || to == me['id']
      return json(res, 400, { error: 'rules' }) unless MACHINES.include?(b['machine']) && DUEL_BETS.include?(b['bet']) && b['spins'] == 10
      return json(res, 400, { error: 'score' }) unless valid_score(b['score'], b['bet'], b['spins'])
      return json(res, 404, { error: 'unknown' }) unless DB[to]
      id = SecureRandom.hex(12)
      LOCK.synchronize do
        open = DUELS.values.count { |d| d['a'] == me['id'] && d['status'] == 'open' }
        return json(res, 429, { error: 'too-many' }) if open >= 20
        t = now_ms
        DUELS[id] = { 'id' => id, 'a' => me['id'], 'b' => to, 'machine' => b['machine'], 'bet' => b['bet'], 'spins' => b['spins'],
                      'a_score' => b['score'], 'b_score' => nil, 'status' => 'open', 'created' => t, 'updated' => t }
        persist_duels
      end
      return json(res, 200, { ok: true, id: id })
    end
    if (m = %r{\A/api/duel/([a-z0-9]{8,40})\z}.match(path)) && req.request_method == 'PUT'
      b = body_of(req)
      return json(res, 400, { error: 'body' }) unless b
      LOCK.synchronize do
        d = DUELS[m[1]]
        return json(res, 404, { error: 'unknown' }) unless d && d['b'] == me['id']
        return json(res, 409, { error: 'closed' }) if d['status'] != 'open' || now_ms - d['created'] > DUEL_EXPIRE
        if b['decline'] == true
          d['status'] = 'declined'
        else
          return json(res, 400, { error: 'score' }) unless valid_score(b['score'], d['bet'], d['spins'])
          d['b_score'] = b['score']
          d['status'] = 'done'
        end
        d['updated'] = now_ms
        persist_duels
        return json(res, 200, { duel: duel_view(d, me['id']) })
      end
    end
    json(res, 404, { error: 'not found' })
  end

  def do_OPTIONS(_req, res)
    cors(res)
    res.status = 204
  end

  def do_GET(req, res)
    path = req.path
    return duels_route(req, res) if path == '/api/duels'
    return json(res, 200, { set: !admin_row.nil? }) if path == '/api/admin'
    if path == '/api/friends'
      ids = req.query['ids'].to_s.split(',').select { |i| ID_RE.match?(i) }.uniq.first(60)
      list = LOCK.synchronize { ids.map { |i| DB[i] }.compact.map { |p| public_row(p) } }
      return json(res, 200, { players: list })
    end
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

  def do_POST(req, res)
    return duels_route(req, res) if req.path == '/api/duel'
    if req.path == '/api/admin'
      row = admin_row
      return json(res, 503, { error: 'not-set' }) unless row
      given = (body_of(req) || {})['password'].to_s
      return json(res, 200, { ok: true }) if !given.empty? && pbkdf2(given, row['salt']) == row['hash']
      sleep 0.8
      return json(res, 403, { error: 'password' })
    end
    if req.path == '/api/admin/setup'
      me = auth(req)
      return json(res, 403, { error: 'token' }) unless me
      given = (body_of(req) || {})['password'].to_s
      return json(res, 400, { error: 'too-short' }) unless given.length.between?(6, 200)
      LOCK.synchronize do
        return json(res, 409, { error: 'already-set' }) if admin_row
        salt = SecureRandom.hex(16)
        File.write(ADMIN_FILE, JSON.generate({ salt: salt, hash: pbkdf2(given, salt), owner: me['id'] }))
      end
      return json(res, 200, { ok: true })
    end
    json(res, 404, { error: 'not found' })
  end

  def do_PUT(req, res)
    return duels_route(req, res) if req.path.start_with?('/api/duel/')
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
