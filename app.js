class App {
  constructor() {
    this.currentUser = null;
    this.role = null;
    this.db = null;
    this.auth = null;
    this.chartGastos = null;
    this.chartMotoristas = null;
    this.todasViagens = [];
    this.todosVeiculos = [];
    this.todosUsuarios = [];
  }

  init() {
    // Inicializa Firebase
    firebase.initializeApp(firebaseConfig);
    this.auth = firebase.auth();
    this.db = firebase.firestore();

    // Bind de eventos de auth
    document.getElementById('login-form').onsubmit = (e) => this.login(e);
    document.getElementById('cadastro-form').onsubmit = (e) => this.cadastrar(e);

    // Listener de autenticação
    this.auth.onAuthStateChanged((user) => this.onAuthStateChanged(user));

    // Calcular total no modal ao digitar
    ['nv-distancia', 'nv-diesel-v', 'nv-arla', 'nv-outras'].forEach((id) => {
      document.getElementById(id).oninput = () => this.calcularTotalModal();
    });
  }

  /* ====================== AUTH ====================== */
  onAuthStateChanged(user) {
    this.currentUser = user;
    const loginView = document.getElementById('login-view');
    const dashMotorista = document.getElementById('dashboard-motorista');
    const dashAdmin = document.getElementById('dashboard-admin');
    const navUser = document.getElementById('nav-user');
    const navName = document.getElementById('nav-user-name');

    if (!user) {
      loginView.classList.remove('hidden');
      dashMotorista.classList.add('hidden');
      dashAdmin.classList.add('hidden');
      navUser.classList.add('hidden');
      return;
    }

    loginView.classList.add('hidden');
    navUser.classList.remove('hidden');
    navName.textContent = user.displayName || user.email;

    this.db.collection('users').doc(user.uid).get().then((doc) => {
      this.role = doc.exists ? (doc.data().role || 'motorista') : 'motorista';
      navName.textContent = (doc.exists && doc.data().nome) ? doc.data().nome : (user.displayName || user.email);

      if (this.role === 'admin') {
        dashMotorista.classList.add('hidden');
        dashAdmin.classList.remove('hidden');
        this.renderAdmin();
      } else {
        dashAdmin.classList.add('hidden');
        dashMotorista.classList.remove('hidden');
        this.renderMotorista();
      }
    }).catch(() => {
      this.role = 'motorista';
      dashMotorista.classList.remove('hidden');
      dashAdmin.classList.add('hidden');
      this.renderMotorista();
    });
  }

  login(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const senha = document.getElementById('login-senha').value;
    this.auth.signInWithEmailAndPassword(email, senha).catch((err) => {
      alert('Erro ao entrar: ' + err.message);
    });
  }

  cadastrar(e) {
    e.preventDefault();
    const nome = document.getElementById('cad-nome').value;
    const email = document.getElementById('cad-email').value;
    const senha = document.getElementById('cad-senha').value;
    const role = document.getElementById('cad-role').value;

    this.auth.createUserWithEmailAndPassword(email, senha)
      .then((cred) => {
        return cred.user.updateProfile({ displayName: nome }).then(() => cred.user);
      })
      .then((user) => {
        return this.db.collection('users').doc(user.uid).set({
          nome,
          email,
          role,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      })
      .then(() => {
        alert('Conta criada com sucesso! Faça login.');
        this.hideCadastro();
      })
      .catch((err) => alert('Erro ao criar conta: ' + err.message));
  }

  showCadastro() {
    document.getElementById('cadastro-view').classList.remove('hidden');
  }
  hideCadastro() {
    document.getElementById('cadastro-view').classList.add('hidden');
    document.getElementById('cadastro-form').reset();
  }

  signOut() {
    this.auth.signOut();
  }

  /* ====================== MOTORISTA ====================== */
  renderMotorista() {
    this.loadResumoMotorista();
    this.loadVeiculosSelect('nv-veiculo');
    this.loadMinhasViagens();
  }

  async loadResumoMotorista() {
    const uid = this.currentUser.uid;
    const snap = await this.db.collection('viagens').where('motoristaId', '==', uid).get();
    let totalViagens = 0;
    let totalDist = 0;
    let totalGasto = 0;

    snap.forEach((doc) => {
      const v = doc.data();
      totalViagens++;
      totalDist += Number(v.distanciaKm || 0);
      totalGasto += Number(v.valorTotal || 0);
    });

    document.getElementById('m-card-total').textContent = totalViagens;
    document.getElementById('m-card-dist').textContent = totalDist.toFixed(1);
    document.getElementById('m-card-gasto').textContent = this.formatMoney(totalGasto);
  }

  async loadMinhasViagens() {
    const uid = this.currentUser.uid;
    const snap = await this.db.collection('viagens').where('motoristaId', '==', uid).get();
    const tbody = document.getElementById('m-tabela-viagens');
    tbody.innerHTML = '';

    const viagens = [];
    snap.forEach((doc) => viagens.push({ id: doc.id, ...doc.data() }));
    viagens.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

    if (viagens.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="p-4 text-center text-gray-500">Nenhuma viagem cadastrada.</td></tr>`;
      return;
    }

    viagens.forEach((v) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="p-3 text-gray-700">${this.formatDate(v.createdAt)}</td>
        <td class="p-3 text-gray-700">${v.placa || '-'} ${v.veiculoModelo ? '(' + v.veiculoModelo + ')' : ''}</td>
        <td class="p-3 text-gray-700">${v.origem} → ${v.destino}</td>
        <td class="p-3 text-gray-700">${Number(v.distanciaKm || 0).toFixed(1)} km</td>
        <td class="p-3 text-gray-700">${Number(v.dieselLitros || 0).toFixed(1)} L</td>
        <td class="p-3 text-gray-700">${this.formatMoney(v.arla || 0)}</td>
        <td class="p-3 text-gray-700 font-medium">${this.formatMoney(v.valorTotal || 0)}</td>
        <td class="p-3"><span class="badge badge-${v.status || 'pendente'}">${this.labelStatus(v.status)}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  /* ====================== MODAL NOVA VIAGEM ====================== */
  async abrirModalNovaViagem() {
    document.getElementById('modal-nova-viagem').classList.remove('hidden');
    document.getElementById('form-nova-viagem').reset();
    document.getElementById('nv-data').valueAsDate = new Date();
    await this.loadVeiculosSelect('nv-veiculo');
    this.calcularTotalModal();
  }

  fecharModal() {
    document.getElementById('modal-nova-viagem').classList.add('hidden');
  }

  async loadVeiculosSelect(selectId) {
    const select = document.getElementById(selectId);
    const atual = select.value;
    select.innerHTML = '<option value="">Selecione um veículo</option>';

    const snap = await this.db.collection('veiculos').where('ativo', '==', true).get();
    snap.forEach((doc) => {
      const v = doc.data();
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = `${v.placa} - ${v.modelo || 'Veículo'}`;
      select.appendChild(opt);
    });
    select.value = atual;
  }

  calcularTotalModal() {
    const dieselV = parseFloat(document.getElementById('nv-diesel-v').value) || 0;
    const arla = parseFloat(document.getElementById('nv-arla').value) || 0;
    const outras = parseFloat(document.getElementById('nv-outras').value) || 0;
    const total = dieselV + arla + outras;
    document.getElementById('nv-total').textContent = this.formatMoney(total);
  }

  async salvarViagem(e) {
    e.preventDefault();
    const veiculoId = document.getElementById('nv-veiculo').value;
    const data = document.getElementById('nv-data').value;
    const origem = document.getElementById('nv-origem').value;
    const destino = document.getElementById('nv-destino').value;
    const distancia = parseFloat(document.getElementById('nv-distancia').value) || 0;
    const dieselL = parseFloat(document.getElementById('nv-diesel-l').value) || 0;
    const dieselV = parseFloat(document.getElementById('nv-diesel-v').value) || 0;
    const arla = parseFloat(document.getElementById('nv-arla').value) || 0;
    const outras = parseFloat(document.getElementById('nv-outras').value) || 0;
    const obs = document.getElementById('nv-obs').value;

    if (!veiculoId || !data || !origem || !destino) {
      alert('Preencha veículo, data, origem e destino.');
      return;
    }

    // Buscar dados do veículo para salvar placa/modelo
    let placa = '';
    let modelo = '';
    if (veiculoId) {
      const doc = await this.db.collection('veiculos').doc(veiculoId).get();
      if (doc.exists) {
        placa = doc.data().placa || '';
        modelo = doc.data().modelo || '';
      }
    }

    const valorTotal = dieselV + arla + outras;

    await this.db.collection('viagens').add({
      motoristaId: this.currentUser.uid,
      motoristaNome: this.currentUser.displayName || this.currentUser.email,
      veiculoId,
      veiculoModelo: modelo,
      placa,
      dataSaida: data,
      origem,
      destino,
      distanciaKm: distancia,
      dieselLitros: dieselL,
      dieselValor: dieselV,
      arla,
      outrasDespesas: outras,
      valorTotal,
      status: 'pendente',
      observacoes: obs,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    this.fecharModal();
    this.loadMinhasViagens();
    this.loadResumoMotorista();
  }

  /* ====================== ADMIN ====================== */
  renderAdmin() {
    this.carregarAdmin();
  }

  limparFiltros() {
    document.getElementById('filtro-motorista').value = '';
    document.getElementById('filtro-status').value = '';
    document.getElementById('filtro-inicio').value = '';
    document.getElementById('filtro-fim').value = '';
    this.carregarAdmin();
  }

  async carregarAdmin() {
    await this.loadUsuariosSelect();
    await this.carregarResumoAdmin();
    await this.carregarTabelaAdmin();
    this.carregarGraficos();
  }

  async loadUsuariosSelect() {
    const snap = await this.db.collection('users').where('role', '==', 'motorista').get();
    const select = document.getElementById('filtro-motorista');
    const atual = select.value;
    select.innerHTML = '<option value="">Todos</option>';
    this.todosUsuarios = [];
    snap.forEach((doc) => {
      const u = doc.data();
      this.todosUsuarios.push({ id: doc.id, ...u });
      const opt = document.createElement('option');
      opt.value = doc.id;
      opt.textContent = u.nome || u.email;
      select.appendChild(opt);
    });
    select.value = atual;

    // Select de motorista responsável no cadastro de veículo
    const cv = document.getElementById('cv-motorista');
    const atualCv = cv.value;
    cv.innerHTML = '<option value="">Motorista responsável (opcional)</option>';
    this.todosUsuarios.forEach((u) => {
      const opt = document.createElement('option');
      opt.value = u.id;
      opt.textContent = u.nome || u.email;
      cv.appendChild(opt);
    });
    cv.value = atualCv;
  }

  async carregarResumoAdmin() {
    const snap = await this.db.collection('viagens').get();
    let total = 0, gasto = 0, dieselL = 0, arla = 0;
    snap.forEach((doc) => {
      const v = doc.data();
      total++;
      gasto += Number(v.valorTotal || 0);
      dieselL += Number(v.dieselLitros || 0);
      arla += Number(v.arla || 0);
    });
    document.getElementById('a-card-viagens').textContent = total;
    document.getElementById('a-card-gasto').textContent = this.formatMoney(gasto);
    document.getElementById('a-card-diesel').textContent = dieselL.toFixed(1);
    document.getElementById('a-card-arla').textContent = this.formatMoney(arla);
  }

  async carregarTabelaAdmin() {
    const filtroMotorista = document.getElementById('filtro-motorista').value;
    const filtroStatus = document.getElementById('filtro-status').value;
    const inicio = document.getElementById('filtro-inicio').value;
    const fim = document.getElementById('filtro-fim').value;

    const snap = await this.db.collection('viagens').get();
    let viagens = [];
    snap.forEach((doc) => viagens.push({ id: doc.id, ...doc.data() }));

    // Filtro local (evita necessidade de índices compostos no Firestore)
    viagens = viagens.filter((v) => {
      if (filtroMotorista && v.motoristaId !== filtroMotorista) return false;
      if (filtroStatus && v.status !== filtroStatus) return false;
      if (inicio || fim) {
        const d = v.dataSaida || '';
        if (inicio && d < inicio) return false;
        if (fim && d > fim) return false;
      }
      return true;
    });

    viagens.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    this.todasViagens = viagens;

    const tbody = document.getElementById('a-tabela-viagens');
    tbody.innerHTML = '';

    if (viagens.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="p-4 text-center text-gray-500">Nenhuma viagem encontrada.</td></tr>`;
      return;
    }

    // Mapa de nomes de motoristas
    const nomes = {};
    this.todosUsuarios.forEach((u) => { nomes[u.id] = u.nome || u.email; });

    viagens.forEach((v) => {
      const tr = document.createElement('tr');
      const statusClass = 'badge-' + (v.status || 'pendente');
      tr.innerHTML = `
        <td class="p-3 text-gray-700">${nomes[v.motoristaId] || v.motoristaNome || '-'}</td>
        <td class="p-3 text-gray-700">${v.placa || '-'} ${v.veiculoModelo ? '(' + v.veiculoModelo + ')' : ''}</td>
        <td class="p-3 text-gray-700">${v.origem} → ${v.destino}</td>
        <td class="p-3 text-gray-700">${Number(v.distanciaKm || 0).toFixed(1)} km</td>
        <td class="p-3 text-gray-700">${Number(v.dieselLitros || 0).toFixed(1)} L</td>
        <td class="p-3 text-gray-700">${this.formatMoney(v.arla || 0)}</td>
        <td class="p-3 text-gray-700 font-medium">${this.formatMoney(v.valorTotal || 0)}</td>
        <td class="p-3"><span class="badge ${statusClass}">${this.labelStatus(v.status)}</span></td>
        <td class="p-3">
          <div class="flex gap-1">
            <button onclick="app.mudarStatus('${v.id}', 'aprovada')" class="text-xs text-green-700 hover:underline">Aprovar</button>
            <button onclick="app.mudarStatus('${v.id}', 'rejeitada')" class="text-xs text-red-600 hover:underline">Rejeitar</button>
            <button onclick="app.mudarStatus('${v.id}', 'pendente')" class="text-xs text-gray-600 hover:underline">Pendente</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  async mudarStatus(id, status) {
    await this.db.collection('viagens').doc(id).update({ status });
    this.carregarTabelaAdmin();
    this.carregarResumoAdmin();
    this.carregarGraficos();
  }

  /* ====================== CADASTROS ADMIN ====================== */
  async cadastrarVeiculo(e) {
    e.preventDefault();
    const placa = document.getElementById('cv-placa').value.trim();
    const modelo = document.getElementById('cv-modelo').value.trim();
    const motoristaId = document.getElementById('cv-motorista').value || null;

    if (!placa || !modelo) {
      alert('Preencha placa e modelo.');
      return;
    }

    await this.db.collection('veiculos').add({
      placa,
      modelo,
      motoristaId,
      ativo: true,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    e.target.reset();
    document.getElementById('cv-motorista').value = '';
    this.loadVeiculosSelect('nv-veiculo');
    this.carregarAdmin();
  }

  async cadastrarMotorista(e) {
    e.preventDefault();
    const nome = document.getElementById('cm-nome').value.trim();
    const email = document.getElementById('cm-email').value.trim();
    const cnh = document.getElementById('cm-cnh').value.trim();

    if (!nome || !email || !cnh) {
      alert('Preencha todos os campos.');
      return;
    }

    try {
      const cred = await this.auth.createUserWithEmailAndPassword(email, 'Carreta@2024');
      await cred.user.updateProfile({ displayName: nome });
      await this.db.collection('users').doc(cred.user.uid).set({
        nome,
        email,
        cnh,
        role: 'motorista',
        criadoPorAdmin: true,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      alert('Motorista cadastrado! Senha inicial: Carreta@2024');
      e.target.reset();
      this.carregarAdmin();
    } catch (err) {
      alert('Erro ao criar motorista: ' + err.message);
    }
  }

  /* ====================== GRÁFICOS ====================== */
  carregarGraficos() {
    const viagens = this.todasViagens;

    // Gastos por mês
    const porMes = {};
    viagens.forEach((v) => {
      const d = v.dataSaida || '';
      const mes = d.substring(0, 7); // YYYY-MM
      if (!mes) return;
      porMes[mes] = (porMes[mes] || 0) + Number(v.valorTotal || 0);
    });
    const labelsMes = Object.keys(porMes).sort();
    const dataMes = labelsMes.map((m) => porMes[m]);

    const ctx1 = document.getElementById('graficoGastos').getContext('2d');
    if (this.chartGastos) this.chartGastos.destroy();
    this.chartGastos = new Chart(ctx1, {
      type: 'bar',
      data: {
        labels: labelsMes.map((m) => m === '' ? '-' : m),
        datasets: [{
          label: 'Gasto (R$)',
          data: dataMes,
          backgroundColor: '#4f46e5'
        }]
      },
      options: { responsive: true, plugins: { legend: { display: false } } }
    });

    // Gasto por motorista
    const porMotorista = {};
    viagens.forEach((v) => {
      const nome = v.motoristaNome || v.motoristaId || 'Desconhecido';
      porMotorista[nome] = (porMotorista[nome] || 0) + Number(v.valorTotal || 0);
    });
    const labelsMot = Object.keys(porMotorista);
    const dataMot = labelsMot.map((n) => porMotorista[n]);

    const ctx2 = document.getElementById('graficoMotoristas').getContext('2d');
    if (this.chartMotoristas) this.chartMotoristas.destroy();
    this.chartMotoristas = new Chart(ctx2, {
      type: 'doughnut',
      data: {
        labels: labelsMot,
        datasets: [{
          data: dataMot,
          backgroundColor: ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']
        }]
      },
      options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { font: { size: 11 } } } } }
    });
  }

  /* ====================== UTILITÁRIOS ====================== */
  formatMoney(v) {
    return Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  formatDate(ts) {
    if (!ts) return '-';
    try {
      // Firebase timestamp compat pode ter toDate
      if (ts.toDate) return ts.toDate().toLocaleDateString('pt-BR');
      return new Date(ts).toLocaleDateString('pt-BR');
    } catch (e) {
      return '-';
    }
  }

  labelStatus(status) {
    const map = { pendente: 'Pendente', aprovada: 'Aprovada', rejeitada: 'Rejeitada' };
    return map[status] || 'Pendente';
  }
}

const app = new App();
app.init();
