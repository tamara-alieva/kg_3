const canvas = document.getElementById('canvas3d');
const ctx = canvas.getContext('2d');
const rotationSlider = document.getElementById('rotationSlider');
const rotationValue = document.getElementById('rotationValue');
const scaleSlider = document.getElementById('scaleSlider');
const scaleValue = document.getElementById('scaleValue');
const segmentsSlider = document.getElementById('segmentsSlider');
const segmentsValue = document.getElementById('segmentsValue');
const lightSlider = document.getElementById('lightSlider');
const lightValue = document.getElementById('lightValue');
const cameraSlider = document.getElementById('cameraSlider');
const cameraValue = document.getElementById('cameraValue');
const autoCameraBtn = document.getElementById('autoCameraBtn');
const showWireframeBtn = document.getElementById('showWireframeBtn');
const resetBtn = document.getElementById('resetBtn');
const triangleCount = document.getElementById('triangleCount');
const vertexCount = document.getElementById('vertexCount');

// Настройка размеров канвы
function resizeCanvas() {
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
}

window.addEventListener('resize', () => {
    resizeCanvas();
    drawScene();
});
resizeCanvas();

// Параметры фигуры
let rotationAngle = 0;      // Угол вращения фигуры (градусы)
let scale = 1.0;            // Масштаб (1.0 = 100%)
let segments = 20;          // Количество сегментов вращения
let lightIntensity = 1.0;   // Интенсивность света (0.0-2.0)
let cameraAngle = 0;        // Угол камеры вокруг фигуры
let autoCamera = false;     // Флаг автоматического вращения камеры
let cameraDirection = 1;    // Направление камеры
let figureScale = 200;      // Базовый масштаб фигуры
let showWireframe = false;  // Флаг отображения каркаса
let cameraDistance = 500;   // Расстояние от камеры до центра фигуры

// Определяем исходную кривую для вращения
function generateCurvePoints() {
    const points = [];
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = 0.8 * Math.sin(t * Math.PI);
        const y = (t - 0.5) * 2;
        points.push({x: x, y: y});
    }
    return points;
}

// Создание фигуры вращения
function createRevolutionSurface(curvePoints, segments) {
    const vertices = [];
    const triangles = [];
    
    // Генерируем вершины
    for (let i = 0; i <= segments; i++) {
        const angle = (i / segments) * Math.PI * 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        
        for (let j = 0; j < curvePoints.length; j++) {
            const point = curvePoints[j];
            const x = point.x * cosA * figureScale * scale;
            const y = point.y * figureScale * scale;
            const z = point.x * sinA * figureScale * scale;
            vertices.push({x, y, z});
        }
    }
    
    // Создаем треугольники
    for (let i = 0; i < segments; i++) {
        for (let j = 0; j < curvePoints.length - 1; j++) {
            const v1 = i * curvePoints.length + j;
            const v2 = i * curvePoints.length + j + 1;
            const v3 = ((i + 1) % (segments + 1)) * curvePoints.length + j;
            const v4 = ((i + 1) % (segments + 1)) * curvePoints.length + j + 1;
            
            triangles.push([v1, v2, v3]);
            triangles.push([v2, v4, v3]);
        }
    }
    
    return { vertices, triangles };
}

// Вычисление нормалей
function calculateVertexNormals(vertices, triangles) {
    const normals = new Array(vertices.length).fill().map(() => ({x: 0, y: 0, z: 0}));
    const triangleNormals = [];
    
    // Вычисляем нормали для каждого треугольника
    for (const triangle of triangles) {
        const v1 = vertices[triangle[0]];
        const v2 = vertices[triangle[1]];
        const v3 = vertices[triangle[2]];
        
        // Вычисление векторов сторон треугольника: u = v2 - v1, v = v3 - v1
        const u = {x: v2.x - v1.x, y: v2.y - v1.y, z: v2.z - v1.z};
        const v = {x: v3.x - v1.x, y: v3.y - v1.y, z: v3.z - v1.z};
        
        // Векторное произведение
        const normal = {
            x: u.y * v.z - u.z * v.y,
            y: u.z * v.x - u.x * v.z,
            z: u.x * v.y - u.y * v.x
        };
        
        // Нормализация вектора нормали
        const length = Math.sqrt(normal.x * normal.x + normal.y * normal.y + normal.z * normal.z);
        const normalizedNormal = length > 0 ? {
            x: normal.x / length,
            y: normal.y / length,
            z: normal.z / length
        } : {x: 0, y: 0, z: 0};
        
        triangleNormals.push(normalizedNormal); // Нормаль к поверхности треугольника
        
        // Для метода Фонга: нормаль в вершине = среднее нормалей прилегающих граней
        for (const vertexIndex of triangle) {
            normals[vertexIndex].x += normalizedNormal.x;
            normals[vertexIndex].y += normalizedNormal.y;
            normals[vertexIndex].z += normalizedNormal.z;
        }
    }
    
    // Нормализуем итоговые нормали вершин
    for (const normal of normals) {
        const length = Math.sqrt(normal.x * normal.x + normal.y * normal.y + normal.z * normal.z);
        if (length > 0) {
            normal.x /= length;
            normal.y /= length;
            normal.z /= length;
        }
    }
    
    return { vertexNormals: normals, triangleNormals };
}

// Модель освещения Фонга
function calculateLightIntensity(normal, lightDirection, viewDirection, intensity = 1.0) {
    // Нормализуем входные векторы
    const normalLength = Math.sqrt(normal.x * normal.x + normal.y * normal.y + normal.z * normal.z);
    if (normalLength > 0) {
        normal.x /= normalLength;
        normal.y /= normalLength;
        normal.z /= normalLength;
    }
    
    // Диффузная составляющая (Kd * (N·L))
    const diffuseDot = Math.max(0,
        normal.x * lightDirection.x + 
        normal.y * lightDirection.y + 
        normal.z * lightDirection.z
    );
    
    // Зеркальная составляющая (Ks * (R·S)^n)
    // Вектор отражения R = 2*(N·L)*N - L
    const reflectX = 2 * diffuseDot * normal.x - lightDirection.x;
    const reflectY = 2 * diffuseDot * normal.y - lightDirection.y;
    const reflectZ = 2 * diffuseDot * normal.z - lightDirection.z;
    
    const specularDot = Math.max(0,
        reflectX * viewDirection.x + 
        reflectY * viewDirection.y + 
        reflectZ * viewDirection.z
    );
    
    // Коэффициент Фонга n = 32 (дает более выраженные блики)
    const specular = Math.pow(specularDot, 32);
    
    // Фоновое освещение (Ia * Ka) + диффузное (Il * Kd * (N·L)) + зеркальное (Il * Ks * (R·S)^n)
    const Ia = 0.2; // Фоновый свет
    const Ka = 0.1; // Коэффициент фонового света
    const Kd = 0.6; // Коэффициент диффузного отражения
    const Ks = 0.3; // Коэффициент зеркального отражения
    
    const ambient = Ia * Ka;
    const diffuse = Kd * diffuseDot;
    const specularComponent = Ks * specular;
    
    const result = ambient + diffuse + specularComponent;
    
    return Math.min(1, Math.max(0.15, result * intensity));
}

// Проекция 3D точки на 2D экран с вращающейся камерой
function projectPoint(point, cameraAngle, rotationAngle) {
    const camAngleRad = cameraAngle * Math.PI / 180;
    const rotationRad = rotationAngle * Math.PI / 180;
    
    // Позиция камеры в мировых координатах (вращение по кругу)
    const cameraX = Math.sin(camAngleRad) * cameraDistance;
    const cameraY = 0; // Камера на постоянной высоте
    const cameraZ = Math.cos(camAngleRad) * cameraDistance;
    
    // Направление камеры (смотрит в центр сцены)
    const targetX = 0;
    const targetY = 0;
    const targetZ = 0;
    
    // Вычисляем матрицу вида камеры
    // Вектор вперед (от камеры к цели)
    let forwardX = targetX - cameraX;
    let forwardY = targetY - cameraY;
    let forwardZ = targetZ - cameraZ;
    
    // Нормализуем вектор вперед
    const forwardLength = Math.sqrt(forwardX * forwardX + forwardY * forwardY + forwardZ * forwardZ);
    if (forwardLength > 0) {
        forwardX /= forwardLength;
        forwardY /= forwardLength;
        forwardZ /= forwardLength;
    }
    
    // Вектор вверх (мировой Y)
    const upX = 0;
    const upY = 1;
    const upZ = 0;
    
    // Вектор вправо (перпендикулярно forward и up)
    let rightX = forwardY * upZ - forwardZ * upY;
    let rightY = forwardZ * upX - forwardX * upZ;
    let rightZ = forwardX * upY - forwardY * upX;
    
    // Нормализуем вектор вправо
    const rightLength = Math.sqrt(rightX * rightX + rightY * rightY + rightZ * rightZ);
    if (rightLength > 0) {
        rightX /= rightLength;
        rightY /= rightLength;
        rightZ /= rightLength;
    }
    
    // Пересчитываем вектор вверх
    const realUpX = rightY * forwardZ - rightZ * forwardY;
    const realUpY = rightZ * forwardX - rightX * forwardZ;
    const realUpZ = rightX * forwardY - rightY * forwardX;
    
    // Сначала вращаем точку фигуры
    const cosR = Math.cos(rotationRad);
    const sinR = Math.sin(rotationRad);
    
    let rotatedX = point.x * cosR - point.z * sinR;
    let rotatedY = point.y;
    let rotatedZ = point.x * sinR + point.z * cosR;
    
    // Преобразуем точку в систему координат камеры
    const dx = rotatedX - cameraX;
    const dy = rotatedY - cameraY;
    const dz = rotatedZ - cameraZ;
    
    // Проекция на оси камеры
    const cameraSpaceX = dx * rightX + dy * rightY + dz * rightZ;
    const cameraSpaceY = dx * realUpX + dy * realUpY + dz * realUpZ;
    const cameraSpaceZ = dx * forwardX + dy * forwardY + dz * forwardZ;
    
    // Перспективная проекция
    const fov = 600;
    const nearClip = 1;
    
    // Убедимся, что точка перед камерой
    if (cameraSpaceZ <= nearClip) {
        cameraSpaceZ = nearClip + 0.1;
    }
    
    const scaleFactor = fov / cameraSpaceZ;
    
    return {
        x: cameraSpaceX * scaleFactor + canvas.width / 2,
        y: -cameraSpaceY * scaleFactor + canvas.height / 2, // Инвертируем Y для отображения
        z: cameraSpaceZ, // Расстояние от камеры для сортировки
        worldX: rotatedX,
        worldY: rotatedY,
        worldZ: rotatedZ,
        cameraX: cameraX,
        cameraY: cameraY,
        cameraZ: cameraZ
    };
}

// Вращение нормали
function rotateNormal(normal, rotationAngle) {
    const cosR = Math.cos(rotationAngle);
    const sinR = Math.sin(rotationAngle);
    return {
        x: normal.x * cosR - normal.z * sinR,
        y: normal.y,
        z: normal.x * sinR + normal.z * cosR
    };
}

// Линейная интерполяция нормали
function interpolateNormal(n1, n2, t) {
    const tClamped = Math.max(0, Math.min(1, t));
    
    // Линейная интерполяция компонентов нормали
    const x = n1.x + (n2.x - n1.x) * tClamped;
    const y = n1.y + (n2.y - n1.y) * tClamped;
    const z = n1.z + (n2.z - n1.z) * tClamped;
    
    // Нормализация результата (приведение к длине 1)
    const length = Math.sqrt(x * x + y * y + z * z);
    
    // Если длина очень маленькая или нулевая, возвращаем нулевую нормаль
    if (length < 0.0001) {
        return { x: 0, y: 0, z: 0 };
    }
    
    // Возвращаем нормализованный вектор
    return {
        x: x / length,
        y: y / length,
        z: z / length
    };
}

// Закраска методом Фонга (билинейная интерполяция нормалей)
function drawPhongTriangle(ctx, p1, p2, p3, n1, n2, n3, cameraPos) {
    // Сортируем вершины по Y
    let points = [
        { ...p1, normal: n1 },
        { ...p2, normal: n2 },
        { ...p3, normal: n3 }
    ];
    
    // Сортировка по Y
    points.sort((a, b) => a.y - b.y);
    
    const yMin = Math.max(0, Math.floor(points[0].y));
    const yMax = Math.min(canvas.height - 1, Math.floor(points[2].y));
    
    if (yMin > yMax) return;
    
    // Вычисляем производные для интерполяции
    const dy1 = points[1].y - points[0].y;
    const dy2 = points[2].y - points[0].y;
    const dy3 = points[2].y - points[1].y;
    
    // Избегаем деления на ноль
    if (dy1 <= 0 && dy2 <= 0) return;
    
    // Направление освещения - фиксированное относительно мира
    const lightDirection = {x: 1, y: 1, z: 1};
    const lightLength = Math.sqrt(lightDirection.x*lightDirection.x + lightDirection.y*lightDirection.y + lightDirection.z*lightDirection.z);
    if (lightLength > 0) {
        lightDirection.x /= lightLength;
        lightDirection.y /= lightLength;
        lightDirection.z /= lightLength;
    }
    
    // Направление наблюдения - от точки к камере
    const viewDirection = {
        x: cameraPos.x - ((p1.worldX + p2.worldX + p3.worldX) / 3),
        y: cameraPos.y - ((p1.worldY + p2.worldY + p3.worldY) / 3),
        z: cameraPos.z - ((p1.worldZ + p2.worldZ + p3.worldZ) / 3)
    };
    
    // Нормализуем вектор взгляда
    const viewLength = Math.sqrt(viewDirection.x*viewDirection.x + viewDirection.y*viewDirection.y + viewDirection.z*viewDirection.z);
    if (viewLength > 0) {
        viewDirection.x /= viewLength;
        viewDirection.y /= viewLength;
        viewDirection.z /= viewLength;
    }
    
    // Рисуем верхнюю часть треугольника (если есть)
    if (dy1 > 0) {
        const invDy1 = 1 / dy1;
        const invDy2 = 1 / dy2;
        
        const startY = Math.max(yMin, Math.floor(points[0].y));
        const endY = Math.min(yMax, Math.floor(points[1].y));
        
        for (let y = startY; y <= endY; y++) {
            const t1 = (y - points[0].y) * invDy1;
            const t2 = (y - points[0].y) * invDy2;
            
            // Ограничиваем параметры интерполяции
            const t1Clamped = Math.max(0, Math.min(1, t1));
            const t2Clamped = Math.max(0, Math.min(1, t2));
            
            const x1 = points[0].x + (points[1].x - points[0].x) * t1Clamped;
            const x2 = points[0].x + (points[2].x - points[0].x) * t2Clamped;
            
            // Интерполяция нормалей вдоль левого и правого края
            const nLeft = interpolateNormal(points[0].normal, points[1].normal, t1Clamped);
            const nRight = interpolateNormal(points[0].normal, points[2].normal, t2Clamped);
            
            drawPhongLine(ctx, x1, x2, y, nLeft, nRight, lightDirection, viewDirection, cameraPos);
        }
    }
    
    // Рисуем нижнюю часть треугольника (если есть)
    if (dy3 > 0) {
        const invDy3 = 1 / dy3;
        const invDy2 = 1 / dy2;
        
        const startY = Math.max(yMin, Math.floor(points[1].y) + 1);
        const endY = yMax;
        
        for (let y = startY; y <= endY; y++) {
            const t1 = (y - points[1].y) * invDy3;
            const t2 = (y - points[0].y) * invDy2;
            
            // Ограничиваем параметры интерполяции
            const t1Clamped = Math.max(0, Math.min(1, t1));
            const t2Clamped = Math.max(0, Math.min(1, t2));
            
            const x1 = points[1].x + (points[2].x - points[1].x) * t1Clamped;
            const x2 = points[0].x + (points[2].x - points[0].x) * t2Clamped;
            
            // Интерполяция нормалей вдоль левого и правого края
            const nLeft = interpolateNormal(points[1].normal, points[2].normal, t1Clamped);
            const nRight = interpolateNormal(points[0].normal, points[2].normal, t2Clamped);
            
            drawPhongLine(ctx, x1, x2, y, nLeft, nRight, lightDirection, viewDirection, cameraPos);
        }
    }
}

// Рисование линии с интерполяцией нормалей
function drawPhongLine(ctx, x1, x2, y, nLeft, nRight, lightDirection, viewDirection, cameraPos) {
    if (x1 > x2) {
        [x1, x2] = [x2, x1];
        [nLeft, nRight] = [nRight, nLeft];
    }
    
    const startX = Math.max(0, Math.floor(x1 + 0.5)); // Определение начального и конечного Х
    const endX = Math.min(canvas.width - 1, Math.floor(x2 + 0.5));
    
    if (startX > endX) return;
    
    const width = endX - startX + 1;
    if (width <= 0) return;
    
    const imageData = ctx.getImageData(startX, Math.floor(y), width, 1);
    const data = imageData.data;
    
    const dx = x2 - x1;
    
    // Для каждого пикселя в строке
    for (let i = 0; i < width; i++) {
        const xPos = startX + i;
        let t = (dx !== 0) ? (xPos - x1) / dx : 0; // Параметр t для линейной интерполяции
        t = Math.max(0, Math.min(1, t));
        
        // Интерполяция нормали вдоль сканирующей строки
        const interpolatedNormal = interpolateNormal(nLeft, nRight, t);
        
        // Вычисление интенсивности для текущего пикселя
        const intensity = calculateLightIntensity(
            interpolatedNormal, 
            lightDirection, 
            viewDirection, 
            lightIntensity
        );
        
        // Применяем гамма-коррекцию для более плавных переходов
        const gammaCorrected = Math.pow(intensity, 1/2.2);
        const gray = Math.floor(gammaCorrected * 255);
        
        const finalGray = Math.max(30, Math.min(255, gray));
        
        const index = i * 4;
        data[index] = finalGray;
        data[index + 1] = finalGray;
        data[index + 2] = finalGray;
        data[index + 3] = 255;
    }
    ctx.putImageData(imageData, startX, Math.floor(y));
}

// Функция отрисовки границ треугольника
function drawTriangleWireframe(ctx, p1, p2, p3) {
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.strokeStyle = '#ffffffff';
    ctx.lineWidth = 1;
    ctx.stroke();
}

// Проверка видимости треугольника
function isTriangleVisible(v1, v2, v3, normal, cameraPos) {
    // Вектор от центра треугольника к камере
    const centerX = (v1.worldX + v2.worldX + v3.worldX) / 3;
    const centerY = (v1.worldY + v2.worldY + v3.worldY) / 3;
    const centerZ = (v1.worldZ + v2.worldZ + v3.worldZ) / 3;
    
    const viewVector = { // Вектор от центра к камере
        x: cameraPos.x - centerX,
        y: cameraPos.y - centerY,
        z: cameraPos.z - centerZ
    };
    
    // Нормализуем вектор взгляда
    const viewLength = Math.sqrt(viewVector.x * viewVector.x + viewVector.y * viewVector.y + viewVector.z * viewVector.z);
    if (viewLength > 0) {
        viewVector.x /= viewLength;
        viewVector.y /= viewLength;
        viewVector.z /= viewLength;
    }
    
    // Проверяем, смотрит ли нормаль на камеру (скалярное произведение векторов)
    const dot = normal.x * viewVector.x + normal.y * viewVector.y + normal.z * viewVector.z;
    
    // Только треугольники, обращенные к камере
    return dot > 0;
}

// Основная функция отрисовки
function drawScene() {
    // Очистка канвы с плавным фоном
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, '#0a0a15');
    gradient.addColorStop(1, '#151530');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Создаем изображение для двойной буферизации
    const bufferCanvas = document.createElement('canvas');
    bufferCanvas.width = canvas.width;
    bufferCanvas.height = canvas.height;
    const bufferCtx = bufferCanvas.getContext('2d');
    
    // Генерация кривой и создание фигуры вращения
    const curvePoints = generateCurvePoints();
    const {vertices, triangles} = createRevolutionSurface(curvePoints, segments);
    
    // Расчет нормалей
    const { vertexNormals, triangleNormals } = calculateVertexNormals(vertices, triangles);
    
    const rotationRad = rotationAngle * Math.PI / 180;
    
    // Вычисляем позицию камеры
    const cameraAngleRad = cameraAngle * Math.PI / 180;
    const cameraPos = {
        x: Math.sin(cameraAngleRad) * cameraDistance,
        y: 0,
        z: Math.cos(cameraAngleRad) * cameraDistance
    };
    
    // Подготавливаем данные для всех треугольников
    const triangleData = [];
    
    for (let i = 0; i < triangles.length; i++) {
        const triangle = triangles[i];
        const v1 = vertices[triangle[0]];
        const v2 = vertices[triangle[1]];
        const v3 = vertices[triangle[2]];
        
        // Проекция вершин с передачей обоих углов
        const p1 = projectPoint(v1, cameraAngle, rotationAngle);
        const p2 = projectPoint(v2, cameraAngle, rotationAngle);
        const p3 = projectPoint(v3, cameraAngle, rotationAngle);
        
        // Вращаем нормаль треугольника для проверки видимости
        const normal = triangleNormals[i];
        const rotatedNormal = rotateNormal(normal, rotationRad);
        
        // Проверяем видимость относительно камеры
        if (!isTriangleVisible(p1, p2, p3, rotatedNormal, cameraPos)) {
            continue;
        }
        
        // Вращаем нормали вершин
        const n1 = rotateNormal(vertexNormals[triangle[0]], rotationRad);
        const n2 = rotateNormal(vertexNormals[triangle[1]], rotationRad);
        const n3 = rotateNormal(vertexNormals[triangle[2]], rotationRad);
        
        // Вычисляем среднюю глубину для сортировки
        const avgZ = (p1.z + p2.z + p3.z) / 3;
        
        triangleData.push({
            p1, p2, p3,
            n1, n2, n3,
            avgZ
        });
    }
    
    // Сортируем треугольники по глубине
    triangleData.sort((a, b) => b.avgZ - a.avgZ);
    
    // Отрисовываем треугольники методом Фонга в буфер
    for (const data of triangleData) {
        drawPhongTriangle(bufferCtx, data.p1, data.p2, data.p3, data.n1, data.n2, data.n3, cameraPos);
    }
    
    // Если включен режим отображения границ, рисуем их поверх
    if (showWireframe) {
        for (const data of triangleData) {
            drawTriangleWireframe(bufferCtx, data.p1, data.p2, data.p3);
        }
    }
    
    // Копируем буфер на основной канвас
    ctx.drawImage(bufferCanvas, 0, 0);
    
    // Обновление счетчиков
    triangleCount.textContent = triangles.length;
    vertexCount.textContent = vertices.length;
}

// Автоматическое вращение камеры вокруг фигуры
function animateCamera() {
    if (!autoCamera) return;
    
    cameraAngle += cameraDirection;
    
    // Ограничиваем угол от 0 до 360 градусов
    if (cameraAngle >= 360) {
        cameraAngle = 0;
    } else if (cameraAngle < 0) {
        cameraAngle = 359;
    }
    
    cameraSlider.value = cameraAngle;
    cameraValue.textContent = cameraAngle + '°';
    
    drawScene();
    requestAnimationFrame(animateCamera);
}

// Обработчики событий
rotationSlider.addEventListener('input', function() {
    rotationAngle = parseInt(this.value);
    rotationValue.textContent = rotationAngle + '°';
    drawScene();
});

scaleSlider.addEventListener('input', function() {
    scale = parseInt(this.value) / 100;
    scaleValue.textContent = this.value + '%';
    drawScene();
});

segmentsSlider.addEventListener('input', function() {
    segments = parseInt(this.value);
    segmentsValue.textContent = segments;
    drawScene();
});

lightSlider.addEventListener('input', function() {
    lightIntensity = parseFloat(this.value) / 10;
    lightValue.textContent = lightIntensity.toFixed(1);
    drawScene();
});

cameraSlider.addEventListener('input', function() {
    cameraAngle = parseFloat(this.value);
    cameraValue.textContent = cameraAngle + '°';
    drawScene();
});

autoCameraBtn.addEventListener('click', function() {
    autoCamera = !autoCamera;
    this.textContent = autoCamera ? "Остановить камеру" : "Вращать камеру";
    
    if (autoCamera) {
        animateCamera();
    }
});

showWireframeBtn.addEventListener('click', function() {
    showWireframe = !showWireframe;
    this.textContent = showWireframe ? "Скрыть границы" : "Показать границы";
    drawScene();
});

resetBtn.addEventListener('click', function() {
    rotationSlider.value = 0;
    rotationAngle = 0;
    rotationValue.textContent = '0°';
    
    scaleSlider.value = 100;
    scale = 1.0;
    scaleValue.textContent = '100%';
    
    segmentsSlider.value = 20;
    segments = 20;
    segmentsValue.textContent = '20';
    
    lightSlider.value = 10;
    lightIntensity = 1.0;
    lightValue.textContent = '1.0';
    
    cameraSlider.value = 0;
    cameraAngle = 0;
    cameraValue.textContent = '0°';
    
    autoCamera = false;
    autoCameraBtn.textContent = "Вращать камеру";
    
    showWireframe = false;
    showWireframeBtn.textContent = "Показать границы";
    
    drawScene();
});

// Начальная отрисовка
drawScene();

// Обновление значений при загрузке
rotationValue.textContent = rotationSlider.value + '°';
scaleValue.textContent = scaleSlider.value + '%';
segmentsValue.textContent = segmentsSlider.value;
lightValue.textContent = (lightSlider.value / 10).toFixed(1);
cameraValue.textContent = cameraSlider.value + '°';