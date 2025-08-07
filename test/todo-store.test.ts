import { test, expect, describe, beforeEach } from "bun:test";
import { TodoStore } from "../src/todo-store";
import type { Todo, CreateTodoRequest, UpdateTodoRequest } from "../src/types";

describe("TodoStore", () => {
  let todoStore: TodoStore;

  beforeEach(() => {
    todoStore = new TodoStore();
  });

  describe("初期状態", () => {
    test("新しいTodoStoreは空のTodoリストを持つ", () => {
      const todos = todoStore.getAll();
      expect(todos).toEqual([]);
    });
  });

  describe("create", () => {
    test("新しいTodoを作成できる", () => {
      const request: CreateTodoRequest = { title: "テストタスク" };
      const todo = todoStore.create(request);

      expect(todo.id).toBeGreaterThan(0);
      expect(todo.title).toBe("テストタスク");
      expect(todo.completed).toBe(false);
    });

    test("複数のTodoを作成すると、IDが自動増分される", () => {
      const todo1 = todoStore.create({ title: "タスク1" });
      const todo2 = todoStore.create({ title: "タスク2" });

      expect(todo2.id).toBeGreaterThan(todo1.id);
    });

    test("空のタイトルを渡すとエラーを投げる", () => {
      expect(() => {
        todoStore.create({ title: "" });
      }).toThrow("Title cannot be empty");
    });

    test("空白のみのタイトルを渡すとエラーを投げる", () => {
      expect(() => {
        todoStore.create({ title: "   " });
      }).toThrow("Title cannot be empty");
    });
  });

  describe("getAll", () => {
    test("作成したTodoがすべて取得できる", () => {
      const todo1 = todoStore.create({ title: "タスク1" });
      const todo2 = todoStore.create({ title: "タスク2" });

      const todos = todoStore.getAll();
      expect(todos).toHaveLength(2);
      expect(todos).toContainEqual(todo1);
      expect(todos).toContainEqual(todo2);
    });

    test("返されたTodoリストを変更しても元のデータに影響しない", () => {
      todoStore.create({ title: "タスク1" });
      const todos = todoStore.getAll();
      todos.push({ id: 999, title: "悪意のあるタスク", completed: false });

      expect(todoStore.getAll()).toHaveLength(1);
    });
  });

  describe("findById", () => {
    test("存在するIDでTodoを取得できる", () => {
      const createdTodo = todoStore.create({ title: "テストタスク" });
      const foundTodo = todoStore.findById(createdTodo.id);

      expect(foundTodo).toEqual(createdTodo);
    });

    test("存在しないIDの場合はundefinedを返す", () => {
      const todo = todoStore.findById(999);
      expect(todo).toBeUndefined();
    });

    test("返されたTodoを変更しても元のデータに影響しない", () => {
      const createdTodo = todoStore.create({ title: "テストタスク" });
      const foundTodo = todoStore.findById(createdTodo.id);
      
      if (foundTodo) {
        foundTodo.title = "変更されたタイトル";
      }

      const originalTodo = todoStore.findById(createdTodo.id);
      expect(originalTodo?.title).toBe("テストタスク");
    });
  });

  describe("update", () => {
    test("タイトルを更新できる", () => {
      const todo = todoStore.create({ title: "元のタスク" });
      const updatedTodo = todoStore.update(todo.id, { title: "更新されたタスク" });

      expect(updatedTodo?.title).toBe("更新されたタスク");
      expect(updatedTodo?.completed).toBe(false);
      expect(updatedTodo?.id).toBe(todo.id);
    });

    test("完了状態を更新できる", () => {
      const todo = todoStore.create({ title: "テストタスク" });
      const updatedTodo = todoStore.update(todo.id, { completed: true });

      expect(updatedTodo?.completed).toBe(true);
      expect(updatedTodo?.title).toBe("テストタスク");
    });

    test("タイトルと完了状態を同時に更新できる", () => {
      const todo = todoStore.create({ title: "元のタスク" });
      const updatedTodo = todoStore.update(todo.id, { 
        title: "更新されたタスク", 
        completed: true 
      });

      expect(updatedTodo?.title).toBe("更新されたタスク");
      expect(updatedTodo?.completed).toBe(true);
    });

    test("存在しないIDの場合はundefinedを返す", () => {
      const result = todoStore.update(999, { title: "存在しない" });
      expect(result).toBeUndefined();
    });

    test("空のタイトルで更新しようとするとエラーを投げる", () => {
      const todo = todoStore.create({ title: "テストタスク" });
      
      expect(() => {
        todoStore.update(todo.id, { title: "" });
      }).toThrow("Title cannot be empty");
    });

    test("空白のみのタイトルで更新しようとするとエラーを投げる", () => {
      const todo = todoStore.create({ title: "テストタスク" });
      
      expect(() => {
        todoStore.update(todo.id, { title: "   " });
      }).toThrow("Title cannot be empty");
    });

    test("空のupdatesオブジェクトを渡してもエラーにならない", () => {
      const todo = todoStore.create({ title: "テストタスク" });
      const updatedTodo = todoStore.update(todo.id, {});

      expect(updatedTodo).toEqual(todo);
    });
  });

  describe("delete", () => {
    test("存在するTodoを削除できる", () => {
      const todo = todoStore.create({ title: "削除されるタスク" });
      const result = todoStore.delete(todo.id);

      expect(result).toBe(true);
      expect(todoStore.findById(todo.id)).toBeUndefined();
      expect(todoStore.getAll()).toHaveLength(0);
    });

    test("存在しないIDを削除しようとするとfalseを返す", () => {
      const result = todoStore.delete(999);
      expect(result).toBe(false);
    });

    test("複数のTodoがある場合、指定したTodoのみ削除される", () => {
      const todo1 = todoStore.create({ title: "タスク1" });
      const todo2 = todoStore.create({ title: "タスク2" });
      const todo3 = todoStore.create({ title: "タスク3" });

      todoStore.delete(todo2.id);

      const remaining = todoStore.getAll();
      expect(remaining).toHaveLength(2);
      expect(remaining).toContainEqual(todo1);
      expect(remaining).toContainEqual(todo3);
      expect(remaining).not.toContainEqual(todo2);
    });
  });

  describe("防御的プログラミング", () => {
    test("データの整合性が保たれている", () => {
      const todo1 = todoStore.create({ title: "タスク1" });
      const todo2 = todoStore.create({ title: "タスク2" });

      // 外部からの変更を試みる
      const allTodos = todoStore.getAll();
      allTodos[0].title = "悪意のある変更";

      // 元のデータは保護されている
      const originalTodo = todoStore.findById(todo1.id);
      expect(originalTodo?.title).toBe("タスク1");
    });
  });
});