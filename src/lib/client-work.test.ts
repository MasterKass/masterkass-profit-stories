import { describe, expect, it } from "vitest";
import { canOpenClientCabinet, clientWork, isClientRole } from "./client-work";
import { demoTasks } from "./task-board-demo";
import { searchTasks, taskIdFromNumber, taskNumber } from "./task-board";
import { parseAiPlan } from "./task-ai";

describe("цифровой номер и результат работ", () => {
  it("заявки нумеруются с 1001", () => {
    expect(taskNumber("1")).toBe("1001");
    expect(taskNumber("48")).toBe("1048");
    expect(taskIdFromNumber("1001")).toBe("1");
    expect(taskIdFromNumber("№ 1048")).toBe("48");
    expect(taskIdFromNumber("1000")).toBeNull();
    expect(taskIdFromNumber("48")).toBeNull();
  });
  it("точный поиск 1048 не совпадает с 10480 и находит завершённую заявку", () => {
    const tasks = [{ id: "48", title: "Выезд", name: null, status: "done" }, { id: "9480", title: "1048", name: null, status: "new" }, { id: "1048", title: "Другая", name: null, status: "new" }];
    expect(searchTasks(tasks, "1048").map((t) => t.id)).toEqual(["48"]);
  });
  it("номер 1048 идентифицирует ту же заявку в плане помощника", () => {
    expect(parseAiPlan(JSON.stringify({ taskId: "1048", note: "Согласован выезд" }), [{ id: "48", pipeline: "service", stage: "new" }], [])?.taskId).toBe("48");
  });
  it("клиент получает итог подтверждённой работы без внутренней информации", () => {
    const task = demoTasks()[0];
    if (!task) throw new Error("Нет примера");
    const result = clientWork({ ...task, status: "done", doneNote: "Заменён ФН", description: "Внутренняя заметка", assigneePhone: "+79034021777" });
    expect(result.result).toBe("Заменён ФН");
    expect(result.master).toBe("Денис Иващенко");
    expect(result).not.toHaveProperty("description");
    expect(result).not.toHaveProperty("phone");
    expect(result.nextAction).toBeNull();
  });
  it("незакрытая работа не выдаётся за выполненную", () => {
    const task = demoTasks()[0];
    if (!task) throw new Error("Нет примера");
    expect(clientWork({ ...task, doneNote: "Старый итог", status: "in_progress" }).result).toBeNull();
  });
  it("клиентский доступ разрешён четырём ролям, не мастеру и не партнёру", () => {
    for (const role of ["director", "administrator", "accountant", "cashier"]) expect(isClientRole(role)).toBe(true);
    for (const role of ["engineer", "owner", "partner", ""]) expect(isClientRole(role)).toBe(false);
  });
  it("кабинет клиента открывают клиент и владелец, но не мастер и не партнёр", () => {
    for (const role of ["director", "cashier", "owner"]) expect(canOpenClientCabinet(role)).toBe(true);
    for (const role of ["engineer", "partner", ""]) expect(canOpenClientCabinet(role)).toBe(false);
  });
});